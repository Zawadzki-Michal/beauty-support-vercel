import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok } from "@/test/supabaseMock";
import { POST } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

const listEvents = vi.fn();
vi.mock("@/lib/googleCalendar", () => ({
  listEvents: (...args: unknown[]) => listEvents(...args),
}));

function post(body: unknown = {}) {
  return POST(new NextRequest("http://localhost/api/calendar/import-upcoming", { method: "POST", body: JSON.stringify(body) }));
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/calendar/import-upcoming", () => {
  it("returns 502 when listEvents throws", async () => {
    listEvents.mockRejectedValueOnce(new Error("Google Calendar list failed: 500 oops"));
    const res = await post();
    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({ ok: false, detail: "Google Calendar list failed: 500 oops" });
  });

  it("returns zeroed counters when there are no events", async () => {
    listEvents.mockResolvedValueOnce([]);
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([]))); // client
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([]))); // appointment (existing calendar_event_id)

    const res = await post();

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, imported: 0, matched_client: 0, placeholder_client: 0, total_fetched: 0 });
  });

  it("skips events that were already imported (calendar_event_id already known)", async () => {
    listEvents.mockResolvedValueOnce([{ googleEventId: "evt-1", summary: "Manicure Ala", description: null, startAt: "2026-01-05T10:00:00Z" }]);
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([{ id: 5, name: "Ala" }]))); // client
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([{ calendar_event_id: "evt-1" }]))); // appointment

    const res = await post();

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, imported: 0, matched_client: 0, placeholder_client: 0, total_fetched: 1 });
    // Only the two upfront lookups happened - nothing else touched Supabase.
    expect(supabase.from).toHaveBeenCalledTimes(2);
  });

  it("imports an event matched to an existing client by name, creating the placeholder treatment", async () => {
    listEvents.mockResolvedValueOnce([{ googleEventId: "evt-1", summary: "Manicure Ala", description: null, startAt: "2026-01-05T10:00:00Z" }]);
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([{ id: 5, name: "Ala" }]))); // client list
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([]))); // appointment existing ids
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null))); // treatment_type maybeSingle -> none
    const treatmentInsert = makeQueryBuilder(ok({ id: 10 }));
    supabase.from.mockReturnValueOnce(treatmentInsert); // treatment_type insert.select.single
    const apptInsert = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(apptInsert); // appointment insert

    const res = await post();

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, imported: 1, matched_client: 1, placeholder_client: 0, total_fetched: 1 });
    expect(apptInsert.insert).toHaveBeenCalledWith(
      expect.objectContaining({ client_id: 5, treatment_type_id: 10, calendar_event_id: "evt-1", status: "scheduled" })
    );
  });

  it("creates a placeholder client once and reuses it for further unmatched events", async () => {
    listEvents.mockResolvedValueOnce([
      { googleEventId: "evt-1", summary: "Unknown appointment 1", description: null, startAt: "2026-01-05T10:00:00Z" },
      { googleEventId: "evt-2", summary: "Unknown appointment 2", description: null, startAt: "2026-01-06T10:00:00Z" },
    ]);
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([{ id: 5, name: "Ala" }]))); // client list (no name match)
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([]))); // appointment existing ids
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null))); // placeholder client maybeSingle -> none
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 99 }))); // placeholder client insert
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null))); // placeholder treatment maybeSingle -> none
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 100 }))); // placeholder treatment insert
    const apptInsert1 = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(apptInsert1); // event 1 appointment insert
    const apptInsert2 = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(apptInsert2); // event 2 appointment insert (placeholder ids cached, no re-lookup)

    const res = await post();

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, imported: 2, matched_client: 0, placeholder_client: 2, total_fetched: 2 });
    expect(apptInsert1.insert).toHaveBeenCalledWith(expect.objectContaining({ client_id: 99, treatment_type_id: 100 }));
    expect(apptInsert2.insert).toHaveBeenCalledWith(expect.objectContaining({ client_id: 99, treatment_type_id: 100 }));
  });
});

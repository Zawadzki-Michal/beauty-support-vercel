import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok } from "@/test/supabaseMock";
import { POST } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

const listEvents = vi.fn();
vi.mock("@/lib/googleCalendar", () => ({
  listEvents: (...args: unknown[]) => listEvents(...args),
}));

function post(body: unknown) {
  return POST(new NextRequest("http://localhost/api/calendar/import-history", { method: "POST", body: JSON.stringify(body) }));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("GOOGLE_CALENDAR_REFRESH_TOKEN", "some-refresh-token");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/calendar/import-history", () => {
  it("returns 502 when listEvents throws", async () => {
    listEvents.mockRejectedValueOnce(new Error("Google token refresh failed: 400 bad"));
    const res = await post({});
    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({ ok: false, detail: "Google token refresh failed: 400 bad" });
  });

  it("reports the calendar as not configured when there are no events and no refresh token", async () => {
    vi.stubEnv("GOOGLE_CALENDAR_REFRESH_TOKEN", "");
    listEvents.mockResolvedValueOnce([]);
    const res = await post({});
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: false, detail: "Kalendarz Google nie jest jeszcze skonfigurowany." });
  });

  it("imports only events not already cached, and reports totals", async () => {
    listEvents.mockResolvedValueOnce([
      { googleEventId: "evt-1", summary: "Manicure Ala", description: null, startAt: "2026-01-01T10:00:00Z" },
      { googleEventId: "evt-2", summary: "Pedicure Basia", description: null, startAt: "2026-01-02T10:00:00Z" },
    ]);
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([{ google_event_id: "evt-1" }])));
    const insertBuilder = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(insertBuilder);

    const res = await post({ months_back: 3 });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, imported: 1, total_fetched: 2 });
    expect(insertBuilder.insert).toHaveBeenCalledTimes(1);
    expect(insertBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ google_event_id: "evt-2", summary: "Pedicure Basia" })
    );
  });

  it("treats a malformed body as defaults (months_back = 6)", async () => {
    listEvents.mockResolvedValueOnce([]);
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([])));

    const res = await POST(new NextRequest("http://localhost/api/calendar/import-history", { method: "POST", body: "" }));

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, imported: 0, total_fetched: 0 });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError, type QueryResult } from "@/test/supabaseMock";
import { GET } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

// The sms_log query chains an extra `.or(...)` that the shared query-builder
// fixture doesn't implement (it's not in CHAIN_METHODS) - patch it on
// locally rather than editing the shared, read-only fixture.
function makeSmsLogBuilder(result: QueryResult) {
  const builder = makeQueryBuilder(result);
  (builder as Record<string, unknown>).or = vi.fn(() => builder);
  return builder;
}

beforeEach(() => {
  vi.clearAllMocks();
});

function get(id: string) {
  return GET(new Request(`http://localhost/api/clients/${id}/sms-log`), { params: Promise.resolve({ id }) });
}

describe("GET /api/clients/[id]/sms-log", () => {
  it("filters by client_id only when the client has no appointments", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([])));
    const builder = makeSmsLogBuilder(ok([{ id: 1, direction: "outbound", kind: "booking", status: "sent", body: "Hi", error: null, created_at: "x" }]));
    supabase.from.mockReturnValueOnce(builder);

    const res = await get("9");

    expect(res.status).toBe(200);
    expect(builder.or).toHaveBeenCalledWith("client_id.eq.9");
    await expect(res.json()).resolves.toEqual([
      { id: 1, direction: "outbound", kind: "booking", status: "sent", body: "Hi", error: null, created_at: "x" },
    ]);
  });

  it("includes an appointment_id.in(...) clause when the client has appointments", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([{ id: 11 }, { id: 12 }])));
    const builder = makeSmsLogBuilder(ok([]));
    supabase.from.mockReturnValueOnce(builder);

    await get("9");

    expect(builder.or).toHaveBeenCalledWith("client_id.eq.9,appointment_id.in.(11,12)");
  });

  it("returns 500 with the db error message on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([])));
    supabase.from.mockReturnValueOnce(makeSmsLogBuilder(dbError("boom")));

    const res = await get("9");

    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

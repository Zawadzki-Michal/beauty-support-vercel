import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";
import { GET } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/business/income", () => {
  it("merges and sorts appointment + manual income entries, newest first", async () => {
    supabase.from.mockImplementation((table: string) => {
      if (table === "appointment") {
        return makeQueryBuilder(
          ok([
            {
              id: 1,
              scheduled_at: "2026-01-01T09:00:00.000Z",
              price_charged_pln: 100,
              client: { name: "Ala" },
              treatment_type: { name: "Manicure" },
            },
          ])
        );
      }
      return makeQueryBuilder(
        ok([{ id: 2, category: "tip", note: "gift", ts: "2026-01-02T09:00:00.000Z", amount_pln: 50 }])
      );
    });

    const res = await GET(new NextRequest("http://localhost/api/business/income"));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([
      {
        id: "manual-2",
        source: "manual",
        label: "tip",
        sublabel: "gift",
        date: "2026-01-02T09:00:00.000Z",
        amount_pln: 50,
      },
      {
        id: "appt-1",
        source: "appointment",
        label: "Ala",
        sublabel: "Manicure",
        date: "2026-01-01T09:00:00.000Z",
        amount_pln: 100,
      },
    ]);
  });

  it("returns 500 with the db error message when the appointment query fails", async () => {
    supabase.from.mockImplementation((table: string) =>
      table === "appointment" ? makeQueryBuilder(dbError("appt boom")) : makeQueryBuilder(ok([]))
    );
    const res = await GET(new NextRequest("http://localhost/api/business/income"));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "appt boom" });
  });

  it("returns 500 with the db error message when the manual transaction query fails", async () => {
    supabase.from.mockImplementation((table: string) =>
      table === "appointment" ? makeQueryBuilder(ok([])) : makeQueryBuilder(dbError("manual boom"))
    );
    const res = await GET(new NextRequest("http://localhost/api/business/income"));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "manual boom" });
  });
});

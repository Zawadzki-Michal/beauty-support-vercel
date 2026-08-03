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
  it("merges and sorts appointment + manual + voucher-purchase income entries, newest first", async () => {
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
      if (table === "client_voucher") {
        return makeQueryBuilder(
          ok([
            {
              id: 3,
              description: "Pakiet 5 zabiegów",
              amount_total_pln: 500,
              purchased_at: "2026-01-03T09:00:00.000Z",
              client: { name: "Basia" },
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
        id: "voucher-3",
        source: "voucher",
        label: "Basia",
        sublabel: "Pakiet 5 zabiegów",
        date: "2026-01-03T09:00:00.000Z",
        amount_pln: 500,
      },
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

  it("filters the appointment query to exclude voucher-paid visits", async () => {
    const apptBuilder = makeQueryBuilder(ok([]));
    supabase.from.mockImplementation((table: string) => (table === "appointment" ? apptBuilder : makeQueryBuilder(ok([]))));

    await GET(new NextRequest("http://localhost/api/business/income"));

    expect(apptBuilder.is).toHaveBeenCalledWith("paid_via_voucher_id", null);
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
    supabase.from.mockImplementation((table: string) => {
      if (table === "appointment") return makeQueryBuilder(ok([]));
      if (table === "client_voucher") return makeQueryBuilder(ok([]));
      return makeQueryBuilder(dbError("manual boom"));
    });
    const res = await GET(new NextRequest("http://localhost/api/business/income"));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "manual boom" });
  });

  it("returns 500 with the db error message when the voucher query fails", async () => {
    supabase.from.mockImplementation((table: string) => {
      if (table === "client_voucher") return makeQueryBuilder(dbError("voucher boom"));
      return makeQueryBuilder(ok([]));
    });
    const res = await GET(new NextRequest("http://localhost/api/business/income"));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "voucher boom" });
  });
});

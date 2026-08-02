import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock } from "@/test/supabaseMock";
import { GET } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/business/report", () => {
  it("aggregates income, expenses, visit count, and upcoming appointments", async () => {
    let appointmentCall = 0;
    supabase.from.mockImplementation((table: string) => {
      if (table === "appointment") {
        appointmentCall += 1;
        if (appointmentCall === 1) {
          return makeQueryBuilder({ data: [{ price_charged_pln: 100 }, { price_charged_pln: 50 }], error: null });
        }
        return makeQueryBuilder({ data: null, error: null, count: 3 } as never);
      }
      return makeQueryBuilder({ data: [{ amount_pln: 20 }], error: null });
    });

    const res = await GET(new NextRequest("http://localhost/api/business/report?period=today"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      period: "today",
      label: "dziś",
      income_pln: 170, // 150 (appointments) + 20 (manual income)
      visit_count: 2,
      expenses_pln: 20,
      net_pln: 150,
      upcoming_appointments: 3,
    });
  });

  it("defaults to the month period label when no period is given", async () => {
    supabase.from.mockImplementation((table: string) => {
      if (table === "appointment") return makeQueryBuilder({ data: [], error: null, count: 0 } as never);
      return makeQueryBuilder({ data: [], error: null });
    });

    const res = await GET(new NextRequest("http://localhost/api/business/report"));
    const body = await res.json();
    expect(body.period).toBe("month");
    expect(body.label).toBe("w tym miesiącu");
  });

  it("returns 500 with the db error message when any query fails", async () => {
    supabase.from.mockImplementation((table: string) => {
      if (table === "appointment") return makeQueryBuilder({ data: null, error: { message: "appt boom" } });
      return makeQueryBuilder({ data: [], error: null });
    });

    const res = await GET(new NextRequest("http://localhost/api/business/report"));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "appt boom" });
  });
});

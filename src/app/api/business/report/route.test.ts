import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock } from "@/test/supabaseMock";
import { GET } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

beforeEach(() => {
  vi.clearAllMocks();
});

// Query order inside the route's Promise.all: appointment (income, excludes
// voucher-paid) -> appointment (visit count, all completed) ->
// business_transaction (income) -> client_voucher (purchases) ->
// business_transaction (expense) -> appointment (upcoming count).
function mockQueries({
  incomeAppts = [] as { price_charged_pln: number }[],
  visitCount = 0,
  manualIncome = [] as { amount_pln: number }[],
  voucherPurchases = [] as { amount_total_pln: number }[],
  expenses = [] as { amount_pln: number }[],
  upcomingCount = 0,
  apptError,
}: {
  incomeAppts?: { price_charged_pln: number }[];
  visitCount?: number;
  manualIncome?: { amount_pln: number }[];
  voucherPurchases?: { amount_total_pln: number }[];
  expenses?: { amount_pln: number }[];
  upcomingCount?: number;
  apptError?: { message: string };
}) {
  let apptCall = 0;
  let txnCall = 0;
  supabase.from.mockImplementation((table: string) => {
    if (table === "appointment") {
      apptCall += 1;
      if (apptError) return makeQueryBuilder({ data: null, error: apptError });
      if (apptCall === 1) return makeQueryBuilder({ data: incomeAppts, error: null });
      if (apptCall === 2) return makeQueryBuilder({ data: null, error: null, count: visitCount } as never);
      return makeQueryBuilder({ data: null, error: null, count: upcomingCount } as never);
    }
    if (table === "business_transaction") {
      txnCall += 1;
      return makeQueryBuilder({ data: txnCall === 1 ? manualIncome : expenses, error: null });
    }
    if (table === "client_voucher") return makeQueryBuilder({ data: voucherPurchases, error: null });
    return makeQueryBuilder({ data: [], error: null });
  });
}

describe("GET /api/business/report", () => {
  it("aggregates appointment, manual, and voucher-purchase income; visit_count counts every completed visit", async () => {
    mockQueries({
      incomeAppts: [{ price_charged_pln: 100 }, { price_charged_pln: 50 }],
      visitCount: 3, // one more than incomeAppts.length: a 3rd completed visit was voucher-paid
      manualIncome: [{ amount_pln: 20 }],
      voucherPurchases: [{ amount_total_pln: 200 }],
      expenses: [{ amount_pln: 30 }],
      upcomingCount: 3,
    });

    const res = await GET(new NextRequest("http://localhost/api/business/report?period=today"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      period: "today",
      label: "dziś",
      income_pln: 370, // 150 (non-voucher appointments) + 20 (manual) + 200 (vouchers purchased)
      visit_count: 3,
      expenses_pln: 30,
      net_pln: 340,
      upcoming_appointments: 3,
    });
  });

  it("defaults to the month period label when no period is given", async () => {
    mockQueries({});
    const res = await GET(new NextRequest("http://localhost/api/business/report"));
    const body = await res.json();
    expect(body.period).toBe("month");
    expect(body.label).toBe("w tym miesiącu");
  });

  it("returns 500 with the db error message when any query fails", async () => {
    mockQueries({ apptError: { message: "appt boom" } });
    const res = await GET(new NextRequest("http://localhost/api/business/report"));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "appt boom" });
  });
});

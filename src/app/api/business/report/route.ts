import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { warsawPeriodStart } from "@/lib/warsawTime";

// Auth is enforced centrally in src/proxy.ts.

export async function GET(request: NextRequest) {
  const period = (request.nextUrl.searchParams.get("period") || "month") as "today" | "week" | "month";
  const { startUtc, label } = warsawPeriodStart(period);
  const supabase = getSupabase();

  // Appointments paid via a voucher are excluded from appointment-income -
  // that cash was already recognized as income when the voucher was
  // purchased (see the voucherPurchases query below). visit_count still
  // counts every completed visit regardless of how it was paid.
  const [completedApptsIncome, completedApptsCount, manualIncome, voucherPurchases, expenses, upcoming] =
    await Promise.all([
      supabase
        .from("appointment")
        .select("price_charged_pln")
        .eq("status", "completed")
        .is("paid_via_voucher_id", null)
        .gte("scheduled_at", startUtc.toISOString()),
      supabase
        .from("appointment")
        .select("id", { count: "exact", head: true })
        .eq("status", "completed")
        .gte("scheduled_at", startUtc.toISOString()),
      supabase.from("business_transaction").select("amount_pln").eq("kind", "income").gte("ts", startUtc.toISOString()),
      supabase.from("client_voucher").select("amount_total_pln").gte("purchased_at", startUtc.toISOString()),
      supabase.from("business_transaction").select("amount_pln").eq("kind", "expense").gte("ts", startUtc.toISOString()),
      supabase
        .from("appointment")
        .select("id", { count: "exact", head: true })
        .in("status", ["scheduled", "confirmed"])
        .gte("scheduled_at", new Date().toISOString()),
    ]);

  for (const r of [completedApptsIncome, completedApptsCount, manualIncome, voucherPurchases, expenses, upcoming]) {
    if (r.error) return Response.json({ error: r.error.message }, { status: 500 });
  }

  const appointmentIncome = (completedApptsIncome.data ?? []).reduce(
    (sum, a) => sum + Number(a.price_charged_pln || 0),
    0
  );
  const manualIncomeTotal = (manualIncome.data ?? []).reduce((sum, t) => sum + Number(t.amount_pln), 0);
  const voucherIncomeTotal = (voucherPurchases.data ?? []).reduce((sum, v) => sum + Number(v.amount_total_pln), 0);
  const expensesTotal = (expenses.data ?? []).reduce((sum, t) => sum + Number(t.amount_pln), 0);
  const income = appointmentIncome + manualIncomeTotal + voucherIncomeTotal;

  return Response.json({
    period,
    label,
    income_pln: income,
    visit_count: completedApptsCount.count ?? 0,
    expenses_pln: expensesTotal,
    net_pln: income - expensesTotal,
    upcoming_appointments: upcoming.count ?? 0,
  });
}

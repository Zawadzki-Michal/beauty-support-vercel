import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { warsawPeriodStart } from "@/lib/warsawTime";

// Auth is enforced centrally in src/proxy.ts.

export async function GET(request: NextRequest) {
  const period = (request.nextUrl.searchParams.get("period") || "month") as "today" | "week" | "month";
  const { startUtc, label } = warsawPeriodStart(period);
  const supabase = getSupabase();

  const [completedAppts, manualIncome, expenses, upcoming] = await Promise.all([
    supabase
      .from("appointment")
      .select("price_charged_pln")
      .eq("status", "completed")
      .gte("scheduled_at", startUtc.toISOString()),
    supabase.from("business_transaction").select("amount_pln").eq("kind", "income").gte("ts", startUtc.toISOString()),
    supabase.from("business_transaction").select("amount_pln").eq("kind", "expense").gte("ts", startUtc.toISOString()),
    supabase
      .from("appointment")
      .select("id", { count: "exact", head: true })
      .in("status", ["scheduled", "confirmed"])
      .gte("scheduled_at", new Date().toISOString()),
  ]);

  for (const r of [completedAppts, manualIncome, expenses, upcoming]) {
    if (r.error) return Response.json({ error: r.error.message }, { status: 500 });
  }

  const appointmentIncome = (completedAppts.data ?? []).reduce((sum, a) => sum + Number(a.price_charged_pln || 0), 0);
  const manualIncomeTotal = (manualIncome.data ?? []).reduce((sum, t) => sum + Number(t.amount_pln), 0);
  const expensesTotal = (expenses.data ?? []).reduce((sum, t) => sum + Number(t.amount_pln), 0);
  const income = appointmentIncome + manualIncomeTotal;

  return Response.json({
    period,
    label,
    income_pln: income,
    visit_count: completedAppts.data?.length ?? 0,
    expenses_pln: expensesTotal,
    net_pln: income - expensesTotal,
    upcoming_appointments: upcoming.count ?? 0,
  });
}

import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { warsawPeriodStart } from "@/lib/warsawTime";

type ApptRow = {
  id: number;
  scheduled_at: string;
  price_charged_pln: number | null;
  client: { name: string } | null;
  treatment_type: { name: string } | null;
};

type TransactionRow = {
  id: number;
  category: string;
  note: string | null;
  ts: string;
  amount_pln: number;
};

export async function GET(request: NextRequest) {
  const period = (request.nextUrl.searchParams.get("period") || "month") as "today" | "week" | "month";
  const { startUtc } = warsawPeriodStart(period);
  const supabase = getSupabase();

  const [apptRes, manualRes] = await Promise.all([
    supabase
      .from("appointment")
      .select("id, scheduled_at, price_charged_pln, client:client_id(name), treatment_type:treatment_type_id(name)")
      .eq("status", "completed")
      .gte("scheduled_at", startUtc.toISOString())
      .order("scheduled_at", { ascending: false }),
    supabase
      .from("business_transaction")
      .select("id, category, note, ts, amount_pln")
      .eq("kind", "income")
      .gte("ts", startUtc.toISOString())
      .order("ts", { ascending: false }),
  ]);

  if (apptRes.error) return Response.json({ error: apptRes.error.message }, { status: 500 });
  if (manualRes.error) return Response.json({ error: manualRes.error.message }, { status: 500 });

  const entries = [
    ...(apptRes.data as unknown as ApptRow[]).map((a) => ({
      id: `appt-${a.id}`,
      source: "appointment" as const,
      label: a.client?.name ?? "-",
      sublabel: a.treatment_type?.name ?? null,
      date: a.scheduled_at,
      amount_pln: Number(a.price_charged_pln || 0),
    })),
    ...(manualRes.data as unknown as TransactionRow[]).map((t) => ({
      id: `manual-${t.id}`,
      source: "manual" as const,
      label: t.category,
      sublabel: t.note,
      date: t.ts,
      amount_pln: Number(t.amount_pln),
    })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1));

  return Response.json(entries);
}

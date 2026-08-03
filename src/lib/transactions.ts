import { getSupabase } from "@/lib/supabase";
import { parseWarsawLocalIso, warsawPeriodStart } from "@/lib/warsawTime";

export type TransactionKind = "income" | "expense";

export async function listTransactions(kind: TransactionKind, period: "today" | "week" | "month") {
  const { startUtc } = warsawPeriodStart(period);
  return getSupabase()
    .from("business_transaction")
    .select("*")
    .eq("kind", kind)
    .gte("ts", startUtc.toISOString())
    .order("ts", { ascending: false });
}

export async function createTransaction(
  kind: TransactionKind,
  body: { amount_pln?: number; category?: string; note?: string | null; ts?: string }
) {
  if (body.amount_pln == null || !body.category) {
    throw Object.assign(new Error("amount_pln and category are required"), { status: 400 });
  }
  return getSupabase()
    .from("business_transaction")
    .insert({
      kind,
      amount_pln: body.amount_pln,
      category: body.category.trim().toLowerCase(),
      note: body.note ?? null,
      ts: body.ts ? parseWarsawLocalIso(body.ts).toISOString() : new Date().toISOString(),
    })
    .select()
    .single();
}

export async function updateTransaction(
  id: string,
  body: { amount_pln?: number; category?: string; note?: string | null; ts?: string }
) {
  const update: Record<string, unknown> = {};
  if (body.amount_pln != null) update.amount_pln = body.amount_pln;
  if (body.category) update.category = body.category.trim().toLowerCase();
  if (body.note !== undefined) update.note = body.note;
  if (body.ts) update.ts = parseWarsawLocalIso(body.ts).toISOString();
  return getSupabase().from("business_transaction").update(update).eq("id", id).select().single();
}

export async function deleteTransaction(id: string) {
  return getSupabase().from("business_transaction").delete().eq("id", id);
}

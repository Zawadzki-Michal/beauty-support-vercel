import { getSupabase } from "@/lib/supabase";

export type ClientVoucher = {
  id: number;
  client_id: number;
  description: string;
  amount_total_pln: number;
  amount_remaining_pln: number;
  purchased_at: string;
};

export type VoucherWithClient = ClientVoucher & { client_name: string };

export type VoucherRedemption = {
  id: number;
  voucher_id: number;
  appointment_id: number | null;
  amount_pln: number;
  note: string | null;
  redeemed_at: string;
};

function toNumber(row: Record<string, unknown>, field: string): number {
  return Number(row[field]);
}

function voucherDict(row: Record<string, unknown>): ClientVoucher {
  return {
    id: row.id as number,
    client_id: row.client_id as number,
    description: row.description as string,
    amount_total_pln: toNumber(row, "amount_total_pln"),
    amount_remaining_pln: toNumber(row, "amount_remaining_pln"),
    purchased_at: row.purchased_at as string,
  };
}

export async function listClientVouchers(clientId: number) {
  const { data, error } = await getSupabase()
    .from("client_voucher")
    .select("*")
    .eq("client_id", clientId)
    .order("purchased_at", { ascending: false });
  if (error) return { error };
  return { data: (data ?? []).map(voucherDict) };
}

export async function createVoucher(clientId: number, description: string, amountTotalPln: number): Promise<ClientVoucher> {
  const { data, error } = await getSupabase()
    .from("client_voucher")
    .insert({
      client_id: clientId,
      description,
      amount_total_pln: amountTotalPln,
      amount_remaining_pln: amountTotalPln,
    })
    .select()
    .single();
  if (error) throw Object.assign(new Error(error.message), { status: 500 });
  return voucherDict(data);
}

export async function deleteVoucher(clientId: number, voucherId: number) {
  return getSupabase().from("client_voucher").delete().eq("id", voucherId).eq("client_id", clientId);
}

export async function updateVoucher(
  clientId: number,
  voucherId: number,
  body: { description?: string; amount_total_pln?: number; amount_remaining_pln?: number }
): Promise<ClientVoucher> {
  const update: Record<string, unknown> = {};
  if (body.description !== undefined) update.description = body.description;
  if (body.amount_total_pln !== undefined) update.amount_total_pln = body.amount_total_pln;
  if (body.amount_remaining_pln !== undefined) update.amount_remaining_pln = body.amount_remaining_pln;

  const { data, error } = await getSupabase()
    .from("client_voucher")
    .update(update)
    .eq("id", voucherId)
    .eq("client_id", clientId)
    .select()
    .single();
  if (error) throw Object.assign(new Error(error.message), { status: 500 });
  return voucherDict(data);
}

export async function redeemVoucher(
  voucherId: number,
  amountPln: number,
  note: string | null,
  appointmentId: number | null
): Promise<ClientVoucher> {
  const supabase = getSupabase();
  const { data: row } = await supabase.from("client_voucher").select("*").eq("id", voucherId).maybeSingle();
  if (!row) throw Object.assign(new Error("Nie znaleziono vouchera."), { status: 404 });

  const voucher = voucherDict(row);
  if (amountPln <= 0) throw Object.assign(new Error("Kwota musi być większa od zera."), { status: 400 });
  if (amountPln > voucher.amount_remaining_pln) {
    throw Object.assign(new Error("Kwota przekracza pozostałe środki na voucherze."), { status: 400 });
  }

  const remaining = Number((voucher.amount_remaining_pln - amountPln).toFixed(2));

  const { error: redemptionError } = await supabase
    .from("voucher_redemption")
    .insert({ voucher_id: voucherId, appointment_id: appointmentId, amount_pln: amountPln, note });
  if (redemptionError) throw Object.assign(new Error(redemptionError.message), { status: 500 });

  const { data: updated, error: updateError } = await supabase
    .from("client_voucher")
    .update({ amount_remaining_pln: remaining })
    .eq("id", voucherId)
    .select()
    .single();
  if (updateError) throw Object.assign(new Error(updateError.message), { status: 500 });
  return voucherDict(updated);
}

export async function listVoucherRedemptions(voucherId: number) {
  const { data, error } = await getSupabase()
    .from("voucher_redemption")
    .select("*")
    .eq("voucher_id", voucherId)
    .order("redeemed_at", { ascending: false });
  if (error) return { error };
  return { data: (data ?? []) as VoucherRedemption[] };
}

export async function listAllVouchers(activeOnly: boolean): Promise<{ data?: VoucherWithClient[]; error?: { message: string } }> {
  let query = getSupabase()
    .from("client_voucher")
    .select("*, client:client_id(name)")
    .order("purchased_at", { ascending: false });
  if (activeOnly) query = query.gt("amount_remaining_pln", 0);

  const { data, error } = await query;
  if (error) return { error };
  return {
    data: (data ?? []).map((row) => ({
      ...voucherDict(row),
      client_name: (row.client as unknown as { name: string } | null)?.name ?? "-",
    })),
  };
}

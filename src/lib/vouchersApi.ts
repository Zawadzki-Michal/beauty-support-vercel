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

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body as T;
}

export const vouchersApi = {
  listForClient(clientId: number) {
    return fetch(`/api/clients/${clientId}/vouchers`).then((r) => json<ClientVoucher[]>(r));
  },
  create(clientId: number, description: string, amountTotalPln: number) {
    return fetch(`/api/clients/${clientId}/vouchers`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ description, amount_total_pln: amountTotalPln }),
    }).then((r) => json<ClientVoucher>(r));
  },
  update(
    clientId: number,
    voucherId: number,
    input: { description?: string; amount_total_pln?: number; amount_remaining_pln?: number }
  ) {
    return fetch(`/api/clients/${clientId}/vouchers/${voucherId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }).then((r) => json<ClientVoucher>(r));
  },
  remove(clientId: number, voucherId: number) {
    return fetch(`/api/clients/${clientId}/vouchers/${voucherId}`, { method: "DELETE" }).then((r) =>
      json<{ ok: boolean }>(r)
    );
  },
  redeem(clientId: number, voucherId: number, amountPln: number, note?: string, appointmentId?: number) {
    return fetch(`/api/clients/${clientId}/vouchers/${voucherId}/redeem`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ amount_pln: amountPln, note: note || undefined, appointment_id: appointmentId }),
    }).then((r) => json<ClientVoucher>(r));
  },
  listAll(activeOnly?: boolean) {
    const qs = activeOnly ? "?active=true" : "";
    return fetch(`/api/vouchers${qs}`).then((r) => json<VoucherWithClient[]>(r));
  },
  listRedemptions(voucherId: number) {
    return fetch(`/api/vouchers/${voucherId}/redemptions`).then((r) => json<VoucherRedemption[]>(r));
  },
};

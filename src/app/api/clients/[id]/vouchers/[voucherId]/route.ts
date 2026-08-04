import { NextRequest } from "next/server";
import { deleteVoucher, updateVoucher } from "@/lib/vouchers";

type Params = { params: Promise<{ id: string; voucherId: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  const { id, voucherId } = await params;
  const body = await request.json().catch(() => ({}));
  try {
    const data = await updateVoucher(Number(id), Number(voucherId), {
      description: typeof body.description === "string" ? body.description.trim() : undefined,
      amount_total_pln: body.amount_total_pln !== undefined ? Number(body.amount_total_pln) : undefined,
      amount_remaining_pln: body.amount_remaining_pln !== undefined ? Number(body.amount_remaining_pln) : undefined,
    });
    return Response.json(data);
  } catch (e) {
    const err = e as Error & { status?: number };
    return Response.json({ error: err.message }, { status: err.status ?? 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id, voucherId } = await params;
  const { error } = await deleteVoucher(Number(id), Number(voucherId));
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}

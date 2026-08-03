import { NextRequest } from "next/server";
import { redeemVoucher } from "@/lib/vouchers";

type Params = { params: Promise<{ id: string; voucherId: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  const { voucherId } = await params;
  const body = await request.json().catch(() => ({}));
  const amountPln = Number(body.amount_pln);
  const note = body.note ? String(body.note) : null;
  const appointmentId = body.appointment_id ? Number(body.appointment_id) : null;

  if (!Number.isFinite(amountPln) || amountPln <= 0) {
    return Response.json({ error: "amount_pln (> 0) jest wymagane" }, { status: 400 });
  }

  try {
    const data = await redeemVoucher(Number(voucherId), amountPln, note, appointmentId);
    return Response.json(data);
  } catch (e) {
    const err = e as Error & { status?: number };
    return Response.json({ error: err.message }, { status: err.status ?? 500 });
  }
}

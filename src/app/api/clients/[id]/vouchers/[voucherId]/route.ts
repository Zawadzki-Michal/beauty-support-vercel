import { NextRequest } from "next/server";
import { deleteVoucher } from "@/lib/vouchers";

type Params = { params: Promise<{ id: string; voucherId: string }> };

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id, voucherId } = await params;
  const { error } = await deleteVoucher(Number(id), Number(voucherId));
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}

import { NextRequest } from "next/server";
import { listVoucherRedemptions } from "@/lib/vouchers";

type Params = { params: Promise<{ voucherId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { voucherId } = await params;
  const { data, error } = await listVoucherRedemptions(Number(voucherId));
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

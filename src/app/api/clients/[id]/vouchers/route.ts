import { NextRequest } from "next/server";
import { createVoucher, listClientVouchers } from "@/lib/vouchers";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const { data, error } = await listClientVouchers(Number(id));
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const description = (body.description ?? "").trim();
  const amountTotalPln = Number(body.amount_total_pln);

  if (!description || !Number.isFinite(amountTotalPln) || amountTotalPln <= 0) {
    return Response.json({ error: "description i amount_total_pln (> 0) są wymagane" }, { status: 400 });
  }

  try {
    const data = await createVoucher(Number(id), description, amountTotalPln);
    return Response.json(data, { status: 201 });
  } catch (e) {
    const err = e as Error & { status?: number };
    return Response.json({ error: err.message }, { status: err.status ?? 500 });
  }
}

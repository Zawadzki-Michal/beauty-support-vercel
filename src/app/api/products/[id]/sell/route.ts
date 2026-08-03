import { NextRequest } from "next/server";
import { recordSale } from "@/lib/products";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const quantity = Number(body.quantity);
  const priceChargedPln = Number(body.price_charged_pln);
  const clientId = body.client_id ? Number(body.client_id) : null;
  const note = body.note ? String(body.note) : null;

  if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(priceChargedPln) || priceChargedPln < 0) {
    return Response.json({ error: "quantity (> 0) i price_charged_pln (>= 0) są wymagane" }, { status: 400 });
  }

  try {
    const data = await recordSale(Number(id), clientId, quantity, priceChargedPln, note);
    return Response.json(data, { status: 201 });
  } catch (e) {
    const err = e as Error & { status?: number };
    return Response.json({ error: err.message }, { status: err.status ?? 500 });
  }
}

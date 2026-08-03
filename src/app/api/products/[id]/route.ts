import { NextRequest } from "next/server";
import { deleteProduct, updateProduct } from "@/lib/products";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));

  const patch: Parameters<typeof updateProduct>[1] = {};
  if ("name" in body) patch.name = body.name;
  if ("cost_pln" in body) patch.cost_pln = Number(body.cost_pln);
  if ("price_pln" in body) patch.price_pln = Number(body.price_pln);
  if ("low_stock_threshold" in body) patch.low_stock_threshold = Number(body.low_stock_threshold);
  if ("active" in body) patch.active = body.active;
  if ("restock_quantity" in body) patch.restock_quantity = Number(body.restock_quantity);

  try {
    const data = await updateProduct(Number(id), patch);
    return Response.json(data);
  } catch (e) {
    const err = e as Error & { status?: number };
    return Response.json({ error: err.message }, { status: err.status ?? 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const { data, error } = await deleteProduct(Number(id));
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

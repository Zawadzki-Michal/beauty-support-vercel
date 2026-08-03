import { NextRequest } from "next/server";
import { createProduct, listProducts } from "@/lib/products";

export async function GET(request: NextRequest) {
  const activeOnly = request.nextUrl.searchParams.get("active") === "true";
  const { data, error } = await listProducts(activeOnly);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const name = (body.name ?? "").trim();
  const costPln = Number(body.cost_pln);
  const pricePln = Number(body.price_pln);
  const quantity = Number(body.quantity ?? 0);
  const lowStockThreshold = Number(body.low_stock_threshold ?? 2);

  if (!name || !Number.isFinite(costPln) || costPln < 0 || !Number.isFinite(pricePln) || pricePln < 0) {
    return Response.json({ error: "name, cost_pln (>= 0) i price_pln (>= 0) są wymagane" }, { status: 400 });
  }

  try {
    const data = await createProduct(name, costPln, pricePln, quantity, lowStockThreshold);
    return Response.json(data, { status: 201 });
  } catch (e) {
    const err = e as Error & { status?: number };
    return Response.json({ error: err.message }, { status: err.status ?? 500 });
  }
}

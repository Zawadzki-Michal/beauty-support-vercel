import { NextRequest } from "next/server";
import { listSalesForProduct } from "@/lib/products";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const { data, error } = await listSalesForProduct(Number(id));
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

import { NextRequest } from "next/server";
import { listAllVouchers } from "@/lib/vouchers";

export async function GET(request: NextRequest) {
  const activeOnly = request.nextUrl.searchParams.get("active") === "true";
  const { data, error } = await listAllVouchers(activeOnly);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

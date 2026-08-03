import { NextRequest } from "next/server";
import { getProductReport } from "@/lib/products";
import { warsawPeriodStart } from "@/lib/warsawTime";

export async function GET(request: NextRequest) {
  const period = (request.nextUrl.searchParams.get("period") || "month") as "today" | "week" | "month";
  const { startUtc } = warsawPeriodStart(period);
  const { data, error } = await getProductReport(startUtc);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

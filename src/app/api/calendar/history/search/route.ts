import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim();
  if (!q) return Response.json([]);

  const { data, error } = await getSupabase()
    .from("calendar_event_cache")
    .select("id, summary, description, start_at")
    .ilike("summary", `%${q}%`)
    .order("start_at", { ascending: false })
    .limit(50);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

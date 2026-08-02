import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";

// Auth is enforced centrally in src/proxy.ts.

export async function GET() {
  const { data, error } = await getSupabase()
    .from("treatment_type")
    .select("*")
    .eq("active", true)
    .order("name", { ascending: true });

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json(data);
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  if (!body.name || body.price_pln == null || !body.duration_minutes) {
    return Response.json(
      { error: "name, price_pln, duration_minutes are required" },
      { status: 400 }
    );
  }

  const { data, error } = await getSupabase()
    .from("treatment_type")
    .insert({
      name: body.name,
      price_pln: body.price_pln,
      duration_minutes: body.duration_minutes,
    })
    .select()
    .single();

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json(data, { status: 201 });
}

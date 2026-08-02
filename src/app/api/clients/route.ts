import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";

// Auth is enforced centrally in src/proxy.ts — every /api/* request here has
// already passed the login-gate.

export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams.get("search")?.trim();
  const supabase = getSupabase();

  let query = supabase.from("client").select("*").order("name", { ascending: true });
  if (search) {
    query = query.ilike("name", `%${search}%`);
  }

  const { data, error } = await query;
  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json(data);
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  if (!body.name || !body.phone) {
    return Response.json({ error: "name and phone are required" }, { status: 400 });
  }

  const { data, error } = await getSupabase()
    .from("client")
    .insert({
      name: body.name,
      phone: body.phone,
      has_whatsapp: body.has_whatsapp ?? false,
      facebook_handle: body.facebook_handle ?? null,
      preferred_channel: body.preferred_channel ?? "sms",
      notes: body.notes ?? null,
    })
    .select()
    .single();

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json(data, { status: 201 });
}

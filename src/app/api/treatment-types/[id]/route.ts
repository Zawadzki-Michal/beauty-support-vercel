import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));

  const update: Record<string, unknown> = {};
  for (const field of ["name", "price_pln", "duration_minutes"] as const) {
    if (field in body) update[field] = body[field];
  }

  const { data, error } = await getSupabase()
    .from("treatment_type")
    .update(update)
    .eq("id", id)
    .select()
    .maybeSingle();

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return Response.json({ error: "Treatment type not found" }, { status: 404 });
  }
  return Response.json(data);
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const supabase = getSupabase();

  const { count } = await supabase
    .from("appointment")
    .select("id", { count: "exact", head: true })
    .eq("treatment_type_id", id);

  if (count && count > 0) {
    // Has appointment history — soft-delete (hide from active list) instead
    // of a hard delete that would orphan those rows.
    const { error } = await supabase.from("treatment_type").update({ active: false }).eq("id", id);
    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }
    return Response.json({ ok: true, deactivated: true });
  }

  const { error } = await supabase.from("treatment_type").delete().eq("id", id);
  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json({ ok: true });
}

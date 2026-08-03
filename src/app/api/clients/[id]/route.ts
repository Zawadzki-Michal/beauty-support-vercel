import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const supabase = getSupabase();

  const { data: client, error: clientError } = await supabase
    .from("client")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (clientError) {
    return Response.json({ error: clientError.message }, { status: 500 });
  }
  if (!client) {
    return Response.json({ error: "Client not found" }, { status: 404 });
  }

  const { data: appointments, error: appointmentsError } = await supabase
    .from("appointment")
    .select("id, scheduled_at, status, price_charged_pln, paid_via_voucher_id, treatment_type:treatment_type_id(name)")
    .eq("client_id", id)
    .order("scheduled_at", { ascending: false });

  if (appointmentsError) {
    return Response.json({ error: appointmentsError.message }, { status: 500 });
  }

  return Response.json({
    ...client,
    appointments: (appointments ?? []).map((a) => ({
      id: a.id,
      scheduled_at: a.scheduled_at,
      status: a.status,
      price_charged_pln: a.price_charged_pln,
      paid_via_voucher_id: a.paid_via_voucher_id,
      treatment_name: (a.treatment_type as unknown as { name: string } | null)?.name ?? "-",
    })),
  });
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));

  const fields = ["name", "phone", "has_whatsapp", "facebook_handle", "preferred_channel", "notes"] as const;
  const update: Record<string, unknown> = {};
  for (const field of fields) {
    if (field in body) update[field] = body[field];
  }

  const { data, error } = await getSupabase().from("client").update(update).eq("id", id).select().maybeSingle();

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return Response.json({ error: "Client not found" }, { status: 404 });
  }
  return Response.json(data);
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const supabase = getSupabase();

  const { count } = await supabase
    .from("appointment")
    .select("id", { count: "exact", head: true })
    .eq("client_id", id);

  if (count && count > 0) {
    return Response.json(
      { error: "Ta klientka ma zapisane wizyty — nie można jej usunąć, dopóki istnieją." },
      { status: 409 }
    );
  }

  const { error } = await supabase.from("client").delete().eq("id", id);
  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json({ ok: true });
}

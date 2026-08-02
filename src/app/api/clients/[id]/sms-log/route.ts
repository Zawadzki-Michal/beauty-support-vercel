import { getSupabase } from "@/lib/supabase";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = getSupabase();

  // client_id is set directly on every row this app writes (both templated
  // appointment sends and free-text replies), but also check via
  // appointment_id for parity with rows a future SMS-Log migration might
  // bring over that only carry the appointment link.
  const { data: appts } = await supabase.from("appointment").select("id").eq("client_id", id);
  const apptIds = (appts ?? []).map((a) => a.id);

  const filter = apptIds.length > 0 ? `client_id.eq.${id},appointment_id.in.(${apptIds.join(",")})` : `client_id.eq.${id}`;

  const { data, error } = await supabase
    .from("sms_log")
    .select("id, direction, kind, status, body, error, created_at")
    .or(filter)
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

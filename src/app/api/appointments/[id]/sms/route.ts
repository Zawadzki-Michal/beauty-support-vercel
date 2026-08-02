import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { sendSmsForAppointment } from "@/lib/smsSending";
import { KINDS, type SmsKind } from "@/lib/smsTemplates";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const kind = body.kind as SmsKind;
  if (!KINDS.includes(kind)) {
    return Response.json({ error: "kind must be 'booking' or 'confirmation'" }, { status: 400 });
  }

  const supabase = getSupabase();
  const { data: appt, error } = await supabase
    .from("appointment")
    .select("id, scheduled_at, client:client_id(id, phone), treatment_type:treatment_type_id(name)")
    .eq("id", id)
    .maybeSingle();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!appt) return Response.json({ error: "Appointment not found" }, { status: 404 });

  const client = Array.isArray(appt.client) ? appt.client[0] : appt.client;
  const treatment = Array.isArray(appt.treatment_type) ? appt.treatment_type[0] : appt.treatment_type;
  if (!client || !treatment) {
    return Response.json({ error: "Appointment is missing its client or treatment type" }, { status: 500 });
  }

  const result = await sendSmsForAppointment(appt, client, treatment, kind);
  return Response.json({ ok: result.ok, detail: result.ok ? null : result.detail });
}

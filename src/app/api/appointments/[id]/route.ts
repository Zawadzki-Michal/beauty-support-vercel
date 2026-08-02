import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { parseWarsawLocalIso } from "@/lib/warsawTime";

type Params = { params: Promise<{ id: string }> };

const SELECT = "*, client:client_id(name), treatment_type:treatment_type_id(name)";

type Row = {
  id: number;
  client_id: number;
  treatment_type_id: number;
  scheduled_at: string;
  status: string;
  price_charged_pln: number | null;
  note: string | null;
  booking_sms_sent_at: string | null;
  reminder_sent_at: string | null;
  client: { name: string } | null;
  treatment_type: { name: string } | null;
};

function toAppointmentDto(row: Row) {
  return {
    id: row.id,
    client_id: row.client_id,
    client_name: row.client?.name ?? "-",
    treatment_type_id: row.treatment_type_id,
    treatment_name: row.treatment_type?.name ?? "-",
    scheduled_at: row.scheduled_at,
    status: row.status,
    price_charged_pln: row.price_charged_pln,
    note: row.note,
    booking_sms_sent_at: row.booking_sms_sent_at,
    reminder_sent_at: row.reminder_sent_at,
  };
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const supabase = getSupabase();

  const update: Record<string, unknown> = {};
  if ("scheduled_at" in body) update.scheduled_at = parseWarsawLocalIso(body.scheduled_at).toISOString();
  if ("client_id" in body) update.client_id = body.client_id;
  if ("treatment_type_id" in body) update.treatment_type_id = body.treatment_type_id;
  if ("price_charged_pln" in body) update.price_charged_pln = body.price_charged_pln;
  if ("note" in body) update.note = body.note;
  if ("status" in body) {
    update.status = body.status;
    if (body.status === "confirmed") {
      const { data: current } = await supabase.from("appointment").select("confirmed_at").eq("id", id).maybeSingle();
      if (current && !current.confirmed_at) {
        update.confirmed_at = new Date().toISOString();
      }
    }
  }

  const { data, error } = await supabase.from("appointment").update(update).eq("id", id).select(SELECT).maybeSingle();

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return Response.json({ error: "Appointment not found" }, { status: 404 });
  }
  return Response.json(toAppointmentDto(data as unknown as Row));
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const { error } = await getSupabase().from("appointment").delete().eq("id", id);
  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json({ ok: true });
}

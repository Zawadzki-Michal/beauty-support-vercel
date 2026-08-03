import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { parseWarsawLocalIso } from "@/lib/warsawTime";
import { syncAppointmentCalendarEvent } from "@/lib/googleCalendar";

type Row = {
  id: number;
  client_id: number;
  treatment_type_id: number;
  scheduled_at: string;
  status: string;
  price_charged_pln: number | null;
  paid_via_voucher_id: number | null;
  note: string | null;
  booking_sms_sent_at: string | null;
  reminder_sent_at: string | null;
  calendar_event_id: string | null;
  client: { name: string } | null;
  treatment_type: { name: string; duration_minutes: number } | null;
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
    paid_via_voucher_id: row.paid_via_voucher_id,
    note: row.note,
    booking_sms_sent_at: row.booking_sms_sent_at,
    reminder_sent_at: row.reminder_sent_at,
  };
}

const SELECT = "*, client:client_id(name), treatment_type:treatment_type_id(name, duration_minutes)";

// Auth is enforced centrally in src/proxy.ts.

export async function GET(request: NextRequest) {
  const start = request.nextUrl.searchParams.get("start");
  const end = request.nextUrl.searchParams.get("end");
  if (!start || !end) {
    return Response.json({ error: "start and end (YYYY-MM-DD) are required" }, { status: 400 });
  }

  const startUtc = parseWarsawLocalIso(`${start}T00:00:00`);
  const endUtc = new Date(parseWarsawLocalIso(`${end}T00:00:00`).getTime());
  endUtc.setUTCDate(endUtc.getUTCDate() + 1); // inclusive end date -> exclusive upper bound

  const { data, error } = await getSupabase()
    .from("appointment")
    .select(SELECT)
    .gte("scheduled_at", startUtc.toISOString())
    .lt("scheduled_at", endUtc.toISOString())
    .order("scheduled_at", { ascending: true });

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json((data as unknown as Row[]).map(toAppointmentDto));
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  for (const field of ["client_id", "treatment_type_id", "scheduled_at"]) {
    if (!body[field]) {
      return Response.json({ error: `${field} is required` }, { status: 400 });
    }
  }

  const scheduledAt = parseWarsawLocalIso(body.scheduled_at);

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("appointment")
    .insert({
      client_id: body.client_id,
      treatment_type_id: body.treatment_type_id,
      scheduled_at: scheduledAt.toISOString(),
      status: "scheduled",
      price_charged_pln: body.price_charged_pln ?? null,
      note: body.note ?? null,
    })
    .select(SELECT)
    .single();

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  let row = data as unknown as Row;
  if (row.client && row.treatment_type) {
    const eventId = await syncAppointmentCalendarEvent(row, row.client, row.treatment_type);
    if (eventId !== row.calendar_event_id) {
      await supabase.from("appointment").update({ calendar_event_id: eventId }).eq("id", row.id);
      row = { ...row, calendar_event_id: eventId };
    }
  }

  return Response.json(toAppointmentDto(row), { status: 201 });
}

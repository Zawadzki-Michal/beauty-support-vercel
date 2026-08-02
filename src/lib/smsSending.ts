// Shared by the single-appointment SMS endpoint and the bulk "tomorrow's
// reminders" endpoint/cron job, so both stay in sync (same template lookup,
// same sms_log/sent-at bookkeeping). Port of the original app's
// _send_sms_for_appointment in app/routers/appointments.py.

import { getSupabase } from "@/lib/supabase";
import { sendSms, type SendResult } from "@/lib/phoneBridge";
import { getBody, render, type SmsKind } from "@/lib/smsTemplates";
import { warsawTomorrowBounds } from "@/lib/warsawTime";

type Appointment = { id: number; scheduled_at: string };
type Client = { id: number; phone: string };
type TreatmentType = { name: string };

export type TomorrowReminderRow = {
  id: number;
  scheduled_at: string;
  reminder_sent_at: string | null;
  client: { id: number; name: string; phone: string };
  treatment_type: { name: string };
};

/** Every scheduled/confirmed appointment for tomorrow (Europe/Warsaw), sent
 * or not - shared by the candidates preview and the actual send/cron. */
export async function tomorrowReminderRows(): Promise<TomorrowReminderRow[]> {
  const { startUtc, endUtc } = warsawTomorrowBounds();
  const { data, error } = await getSupabase()
    .from("appointment")
    .select("id, scheduled_at, reminder_sent_at, client:client_id(id, name, phone), treatment_type:treatment_type_id(name)")
    .gte("scheduled_at", startUtc.toISOString())
    .lt("scheduled_at", endUtc.toISOString())
    .in("status", ["scheduled", "confirmed"]);
  if (error) throw new Error(error.message);

  // Supabase's generated types report to-one embeds as arrays; normalize
  // here so callers don't have to.
  return (data ?? []).map((row) => ({
    ...row,
    client: Array.isArray(row.client) ? row.client[0] : row.client,
    treatment_type: Array.isArray(row.treatment_type) ? row.treatment_type[0] : row.treatment_type,
  })) as unknown as TomorrowReminderRow[];
}

export async function sendSmsForAppointment(
  appt: Appointment,
  client: Client,
  treatment: TreatmentType,
  kind: SmsKind
): Promise<SendResult> {
  const templateBody = await getBody(kind);
  const text = render(kind, templateBody, treatment, new Date(appt.scheduled_at));
  const result = await sendSms(client.phone, text);

  const supabase = getSupabase();
  const now = new Date().toISOString();

  await supabase.from("sms_log").insert({
    appointment_id: appt.id,
    client_id: client.id,
    direction: "outbound",
    kind,
    phone: client.phone,
    body: text,
    status: result.ok ? "sent" : "failed",
    gateway_message_id: result.ok ? result.messageId : null,
    error: result.ok ? null : result.detail,
    created_at: now,
  });

  if (result.ok) {
    const column = kind === "booking" ? "booking_sms_sent_at" : "reminder_sent_at";
    await supabase.from("appointment").update({ [column]: now }).eq("id", appt.id);
  }

  return result;
}

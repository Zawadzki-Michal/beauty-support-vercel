// Who a click of "Przypomnienia na jutro" would actually text right now -
// used to populate the confirmation popup before sending. Excludes
// appointments that already got their reminder.

import { tomorrowReminderRows } from "@/lib/smsSending";

export async function GET() {
  const rows = await tomorrowReminderRows();
  return Response.json(
    rows
      .filter((r) => r.reminder_sent_at === null)
      .map((r) => ({
        appointment_id: r.id,
        client_id: r.client.id,
        client_name: r.client.name,
        treatment_name: r.treatment_type.name,
        scheduled_at: r.scheduled_at,
      }))
  );
}

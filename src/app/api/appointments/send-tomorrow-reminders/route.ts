// Sends the "confirmation" SMS to unsent appointments scheduled for
// tomorrow. If the body includes appointment_ids, only those are sent (used
// by the confirmation popup after the wife deselects specific clients);
// otherwise every eligible appointment is sent. Skips appointments that
// already have reminder_sent_at set so clicking this more than once in a
// day is harmless. The manual (button-triggered) counterpart to
// /api/cron/sms-reminders, which does the same thing automatically.

import { NextRequest } from "next/server";
import { tomorrowReminderRows } from "@/lib/smsSending";
import { sendSmsForAppointment } from "@/lib/smsSending";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const selectedIds: number[] | undefined = body.appointment_ids;

  let rows = await tomorrowReminderRows();
  if (selectedIds) {
    const selected = new Set(selectedIds);
    rows = rows.filter((r) => selected.has(r.id));
  }

  let sent = 0;
  let failed = 0;
  let skipped = 0;
  for (const row of rows) {
    if (row.reminder_sent_at !== null) {
      skipped++;
      continue;
    }
    const result = await sendSmsForAppointment(row, row.client, row.treatment_type, "confirmation");
    if (result.ok) sent++;
    else failed++;
  }

  return Response.json({ sent, failed, skipped_already_sent: skipped, total: rows.length });
}

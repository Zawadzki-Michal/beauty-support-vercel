// Automated daily version of /api/appointments/send-tomorrow-reminders,
// triggered by Vercel Cron (see vercel.json) - the original app only ever
// had a manual button for this ("Przypomnienia na jutro"); ROADMAP.md calls
// automating it out an explicit opportunity this rebuild should deliver on.
// Vercel signs cron requests with `Authorization: Bearer $CRON_SECRET`
// (see https://vercel.com/docs/cron-jobs/manage-cron-jobs#securing-cron-jobs);
// this route has no browser session to authenticate with otherwise, hence
// its allowlisting in src/proxy.ts.

import { NextRequest } from "next/server";
import { sendSmsForAppointment, tomorrowReminderRows } from "@/lib/smsSending";

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await tomorrowReminderRows();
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

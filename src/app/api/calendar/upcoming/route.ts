// Live read-only preview of upcoming primary-calendar events straight from
// Google - used by the import-upcoming confirmation UI before committing
// them as real appointments.

import { NextRequest } from "next/server";
import { listEvents } from "@/lib/googleCalendar";

export async function GET(request: NextRequest) {
  const daysAhead = Number(request.nextUrl.searchParams.get("days_ahead") ?? 30);
  const now = new Date();
  const timeMax = new Date(now.getTime() + daysAhead * 86400000);

  try {
    const events = await listEvents(now.toISOString(), timeMax.toISOString());
    return Response.json({ ok: true, events });
  } catch (e) {
    return Response.json({ ok: false, detail: (e as Error).message, events: [] }, { status: 502 });
  }
}

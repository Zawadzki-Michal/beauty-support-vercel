// One-time historical import: past primary-calendar events -> read-only
// calendar_event_cache, searchable but not turned into real appointments.
// Port of the original app's app/routers/calendar.py::import_history.

import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { listEvents } from "@/lib/googleCalendar";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const monthsBack = Number(body.months_back ?? 6);

  const now = new Date();
  const timeMin = new Date(now.getTime());
  timeMin.setUTCDate(timeMin.getUTCDate() - monthsBack * 31);

  let events;
  try {
    events = await listEvents(timeMin.toISOString(), now.toISOString());
  } catch (e) {
    return Response.json({ ok: false, detail: (e as Error).message }, { status: 502 });
  }
  if (events.length === 0 && !process.env.GOOGLE_CALENDAR_REFRESH_TOKEN) {
    return Response.json({ ok: false, detail: "Kalendarz Google nie jest jeszcze skonfigurowany." });
  }

  const supabase = getSupabase();
  const { data: existing } = await supabase.from("calendar_event_cache").select("google_event_id");
  const existingIds = new Set((existing ?? []).map((r) => r.google_event_id));

  let imported = 0;
  for (const ev of events) {
    if (existingIds.has(ev.googleEventId)) continue;
    const { error } = await supabase.from("calendar_event_cache").insert({
      google_event_id: ev.googleEventId,
      summary: ev.summary,
      description: ev.description,
      start_at: new Date(ev.startAt).toISOString(),
    });
    if (!error) imported++;
  }

  return Response.json({ ok: true, imported, total_fetched: events.length });
}

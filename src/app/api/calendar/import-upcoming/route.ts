// Turns upcoming Google Calendar events into real appointment rows so they
// show up in the app's own calendar grid, not just the read-only Google
// preview. Best-effort matches an existing client by name found in the
// event summary; unmatched events get a shared placeholder client/treatment
// (visible via the note field) for the wife to fix up by hand. Port of the
// original app's app/routers/calendar.py::import_upcoming.

import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { listEvents } from "@/lib/googleCalendar";

const PLACEHOLDER_CLIENT_NAME = "❌ Nieznana (import Google)";
const PLACEHOLDER_TREATMENT_NAME = "Import z Google (do uzupełnienia)";

async function getOrCreatePlaceholderClient(supabase: ReturnType<typeof getSupabase>): Promise<number> {
  const { data: existing } = await supabase.from("client").select("id").eq("name", PLACEHOLDER_CLIENT_NAME).maybeSingle();
  if (existing) return existing.id;
  const { data, error } = await supabase
    .from("client")
    .insert({
      name: PLACEHOLDER_CLIENT_NAME,
      phone: "-",
      preferred_channel: "sms",
      notes:
        "Automatycznie utworzona przy imporcie wydarzeń z Google Calendar, których nie dało się dopasować do żadnej klientki po nazwie. Popraw dane lub podepnij właściwą klientkę ręcznie.",
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id;
}

async function getOrCreatePlaceholderTreatment(supabase: ReturnType<typeof getSupabase>): Promise<number> {
  const { data: existing } = await supabase
    .from("treatment_type")
    .select("id")
    .eq("name", PLACEHOLDER_TREATMENT_NAME)
    .maybeSingle();
  if (existing) return existing.id;
  const { data, error } = await supabase
    .from("treatment_type")
    .insert({ name: PLACEHOLDER_TREATMENT_NAME, price_pln: 0, duration_minutes: 60, active: false })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id;
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const daysAhead = Number(body.days_ahead ?? 30);

  const now = new Date();
  const timeMax = new Date(now.getTime() + daysAhead * 86400000);

  let events;
  try {
    events = await listEvents(now.toISOString(), timeMax.toISOString());
  } catch (e) {
    return Response.json({ ok: false, detail: (e as Error).message }, { status: 502 });
  }

  const supabase = getSupabase();
  const { data: clients } = await supabase.from("client").select("id, name").neq("name", PLACEHOLDER_CLIENT_NAME);
  const { data: existingAppts } = await supabase
    .from("appointment")
    .select("calendar_event_id")
    .not("calendar_event_id", "is", null);
  const existingIds = new Set((existingAppts ?? []).map((a) => a.calendar_event_id));

  function matchClient(summary: string): number | null {
    const lower = summary.toLowerCase();
    for (const c of clients ?? []) {
      if (lower.includes(c.name.toLowerCase())) return c.id;
    }
    return null;
  }

  let imported = 0;
  let matched = 0;
  let placeholder = 0;
  let placeholderClientId: number | null = null;
  let placeholderTreatmentId: number | null = null;

  for (const ev of events) {
    if (existingIds.has(ev.googleEventId)) continue;

    let clientId = matchClient(ev.summary);
    if (clientId) {
      matched++;
    } else {
      placeholderClientId ??= await getOrCreatePlaceholderClient(supabase);
      clientId = placeholderClientId;
      placeholder++;
    }
    placeholderTreatmentId ??= await getOrCreatePlaceholderTreatment(supabase);

    const { error } = await supabase.from("appointment").insert({
      client_id: clientId,
      treatment_type_id: placeholderTreatmentId,
      scheduled_at: new Date(ev.startAt).toISOString(),
      status: "scheduled",
      calendar_event_id: ev.googleEventId,
      note: ev.summary,
    });
    if (!error) imported++;
  }

  return Response.json({ ok: true, imported, matched_client: matched, placeholder_client: placeholder, total_fetched: events.length });
}

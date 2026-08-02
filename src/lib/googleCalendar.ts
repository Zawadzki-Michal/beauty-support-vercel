// Google Calendar sync — mirrors the original FastAPI app's
// app/calendar_client.py + app/appointment_service.py::_sync_calendar_event.
// Pushes appointments to the wife's `primary` Google Calendar; a missing
// refresh token is treated as "not configured yet", not an error, since the
// appointment itself already lives in Supabase regardless of calendar sync.

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const CALENDAR_API_BASE = "https://www.googleapis.com/calendar/v3";

function configured(): boolean {
  return !!(
    process.env.GOOGLE_OAUTH_CLIENT_ID &&
    process.env.GOOGLE_OAUTH_CLIENT_SECRET &&
    process.env.GOOGLE_CALENDAR_REFRESH_TOKEN
  );
}

// Module-level cache so warm serverless invocations reuse the access token
// instead of hitting the token endpoint on every request — there's no Redis
// here, so this is best-effort (cold starts just refetch).
let cachedToken: { value: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.value;

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_OAUTH_CLIENT_ID!,
      client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET!,
      refresh_token: process.env.GOOGLE_CALENDAR_REFRESH_TOKEN!,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) throw new Error(`Google token refresh failed: ${res.status} ${await res.text()}`);
  const data = await res.json();
  cachedToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in - 60) * 1000 };
  return cachedToken.value;
}

type EventFields = { title?: string; startIso?: string; endIso?: string; description?: string | null };

export async function createEvent(opts: {
  title: string;
  startIso: string;
  endIso: string;
  description?: string | null;
}): Promise<string | null> {
  if (!configured()) return null;

  const token = await getAccessToken();
  const body: Record<string, unknown> = {
    summary: opts.title,
    start: { dateTime: opts.startIso, timeZone: "Europe/Warsaw" },
    end: { dateTime: opts.endIso, timeZone: "Europe/Warsaw" },
  };
  if (opts.description) body.description = opts.description;

  const res = await fetch(`${CALENDAR_API_BASE}/calendars/primary/events`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Google Calendar create failed: ${res.status} ${await res.text()}`);
  const data = await res.json();
  return data.id as string;
}

export async function updateEvent(eventId: string | null, opts: EventFields): Promise<void> {
  if (!configured() || !eventId) return;

  const body: Record<string, unknown> = {};
  if (opts.title !== undefined) body.summary = opts.title;
  if (opts.startIso !== undefined) body.start = { dateTime: opts.startIso, timeZone: "Europe/Warsaw" };
  if (opts.endIso !== undefined) body.end = { dateTime: opts.endIso, timeZone: "Europe/Warsaw" };
  if (opts.description !== undefined) body.description = opts.description;
  if (Object.keys(body).length === 0) return;

  const token = await getAccessToken();
  const res = await fetch(`${CALENDAR_API_BASE}/calendars/primary/events/${eventId}`, {
    method: "PATCH",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok && res.status !== 404) throw new Error(`Google Calendar update failed: ${res.status} ${await res.text()}`);
}

export async function deleteEvent(eventId: string | null): Promise<void> {
  if (!configured() || !eventId) return;

  const token = await getAccessToken();
  const res = await fetch(`${CALENDAR_API_BASE}/calendars/primary/events/${eventId}`, {
    method: "DELETE",
    headers: { authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 404) throw new Error(`Google Calendar delete failed: ${res.status} ${await res.text()}`);
}

export type GoogleCalendarEvent = { googleEventId: string; summary: string; description: string | null; startAt: string };

/** Fetches primary-calendar events between timeMin/timeMax (paginated) - a
 * live view straight from Google, so events booked directly in Google
 * Calendar (not through this app) show up too. Used by both the historical
 * import (calendar_event_cache) and the upcoming-events import (real
 * Appointment rows). */
export async function listEvents(timeMinIso: string, timeMaxIso: string): Promise<GoogleCalendarEvent[]> {
  if (!configured()) return [];

  const token = await getAccessToken();
  const events: GoogleCalendarEvent[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      timeMin: timeMinIso,
      timeMax: timeMaxIso,
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "250",
    });
    if (pageToken) params.set("pageToken", pageToken);

    const res = await fetch(`${CALENDAR_API_BASE}/calendars/primary/events?${params}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Google Calendar list failed: ${res.status} ${await res.text()}`);
    const data = await res.json();

    for (const ev of data.items ?? []) {
      const start = ev.start?.dateTime ?? ev.start?.date;
      if (!start) continue;
      events.push({
        googleEventId: ev.id,
        summary: ev.summary || "(bez tytułu)",
        description: ev.description ?? null,
        startAt: start,
      });
    }
    pageToken = data.nextPageToken;
  } while (pageToken);

  return events;
}

/** Creates, updates, or deletes the linked Google Calendar event to match an
 * appointment's current state — mirrors _sync_calendar_event in the original
 * app. Returns the calendar_event_id that should be persisted on the
 * appointment row (null once cancelled/cleared). */
export async function syncAppointmentCalendarEvent(
  appt: { calendar_event_id: string | null; status: string; scheduled_at: string; note: string | null },
  client: { name: string },
  treatment: { name: string; duration_minutes: number }
): Promise<string | null> {
  if (appt.status === "cancelled") {
    if (appt.calendar_event_id) await deleteEvent(appt.calendar_event_id);
    return null;
  }

  const start = new Date(appt.scheduled_at);
  const end = new Date(start.getTime() + treatment.duration_minutes * 60000);
  const title = `${client.name} — ${treatment.name}`;
  const fields = { title, startIso: start.toISOString(), endIso: end.toISOString(), description: appt.note };

  if (appt.calendar_event_id) {
    await updateEvent(appt.calendar_event_id, fields);
    return appt.calendar_event_id;
  }
  return createEvent(fields);
}

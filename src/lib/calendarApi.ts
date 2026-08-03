export type TreatmentType = {
  id: number;
  name: string;
  price_pln: number;
  duration_minutes: number;
  active: boolean;
};

export type Appointment = {
  id: number;
  client_id: number;
  client_name: string;
  treatment_type_id: number;
  treatment_name: string;
  scheduled_at: string;
  status: "scheduled" | "confirmed" | "cancelled" | "completed" | "no_show";
  price_charged_pln: number | null;
  paid_via_voucher_id: number | null;
  note: string | null;
  booking_sms_sent_at: string | null;
  reminder_sent_at: string | null;
};

export type AppointmentInput = {
  client_id: number;
  treatment_type_id: number;
  scheduled_at: string;
  price_charged_pln?: number | null;
  note?: string | null;
};

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return body as T;
}

export const treatmentTypesApi = {
  list() {
    return fetch("/api/treatment-types").then((r) => json<TreatmentType[]>(r));
  },
  create(input: { name: string; price_pln: number; duration_minutes: number }) {
    return fetch("/api/treatment-types", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }).then((r) => json<TreatmentType>(r));
  },
  update(id: number, input: Partial<{ name: string; price_pln: number; duration_minutes: number }>) {
    return fetch(`/api/treatment-types/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }).then((r) => json<TreatmentType>(r));
  },
  remove(id: number) {
    return fetch(`/api/treatment-types/${id}`, { method: "DELETE" }).then((r) =>
      json<{ ok: boolean; deactivated?: boolean }>(r)
    );
  },
};

export type UpcomingGoogleEvent = { googleEventId: string; summary: string; description: string | null; startAt: string };
export type CalendarHistoryEntry = { id: number; summary: string; description: string | null; start_at: string };

export const calendarImportApi = {
  upcoming(daysAhead = 30) {
    return fetch(`/api/calendar/upcoming?days_ahead=${daysAhead}`).then((r) =>
      json<{ ok: boolean; detail?: string; events: UpcomingGoogleEvent[] }>(r)
    );
  },
  importUpcoming(daysAhead = 30) {
    return fetch("/api/calendar/import-upcoming", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ days_ahead: daysAhead }),
    }).then((r) =>
      json<{ ok: boolean; detail?: string; imported: number; matched_client: number; placeholder_client: number; total_fetched: number }>(
        r
      )
    );
  },
  importHistory(monthsBack = 6) {
    return fetch("/api/calendar/import-history", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ months_back: monthsBack }),
    }).then((r) => json<{ ok: boolean; detail?: string; imported: number; total_fetched: number }>(r));
  },
  searchHistory(q: string) {
    return fetch(`/api/calendar/history/search?q=${encodeURIComponent(q)}`).then((r) => json<CalendarHistoryEntry[]>(r));
  },
};

export const appointmentsApi = {
  list(startIsoDate: string, endIsoDate: string) {
    return fetch(`/api/appointments?start=${startIsoDate}&end=${endIsoDate}`).then((r) =>
      json<Appointment[]>(r)
    );
  },
  create(input: AppointmentInput) {
    return fetch("/api/appointments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }).then((r) => json<Appointment>(r));
  },
  update(id: number, patch: Partial<AppointmentInput & { status: Appointment["status"]; paid_via_voucher_id: number | null }>) {
    return fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }).then((r) => json<Appointment>(r));
  },
  remove(id: number) {
    return fetch(`/api/appointments/${id}`, { method: "DELETE" }).then((r) => json<{ ok: boolean }>(r));
  },
};

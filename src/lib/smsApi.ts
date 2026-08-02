export type SmsLogEntry = {
  id: number;
  direction: "outbound" | "inbound";
  kind: "booking" | "confirmation" | null;
  status: "sent" | "failed" | "received";
  body: string;
  error: string | null;
  created_at: string;
};

export type SmsTemplateEntry = { kind: "booking" | "confirmation"; body: string; is_default: boolean };

export type ReminderCandidate = {
  appointment_id: number;
  client_id: number;
  client_name: string;
  treatment_name: string;
  scheduled_at: string;
};

export type GatewayStatus = { configured: boolean; online: boolean; lastSeen: string | null };

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body as T;
}

export const smsApi = {
  clientLog(clientId: number) {
    return fetch(`/api/clients/${clientId}/sms-log`).then((r) => json<SmsLogEntry[]>(r));
  },
  sendToClient(clientId: number, text: string) {
    return fetch(`/api/clients/${clientId}/sms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    }).then((r) => json<{ ok: boolean; detail: string | null }>(r));
  },
  sendForAppointment(appointmentId: number, kind: "booking" | "confirmation") {
    return fetch(`/api/appointments/${appointmentId}/sms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind }),
    }).then((r) => json<{ ok: boolean; detail: string | null }>(r));
  },
  tomorrowCandidates() {
    return fetch(`/api/appointments/tomorrow-reminders-candidates`).then((r) => json<ReminderCandidate[]>(r));
  },
  sendTomorrowReminders(appointmentIds?: number[]) {
    return fetch(`/api/appointments/send-tomorrow-reminders`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(appointmentIds ? { appointment_ids: appointmentIds } : {}),
    }).then((r) => json<{ sent: number; failed: number; skipped_already_sent: number; total: number }>(r));
  },
  templates() {
    return fetch(`/api/sms-templates`).then((r) => json<SmsTemplateEntry[]>(r));
  },
  updateTemplate(kind: "booking" | "confirmation", body: string) {
    return fetch(`/api/sms-templates/${kind}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body }),
    }).then((r) => json<SmsTemplateEntry>(r));
  },
  gatewayStatus() {
    return fetch(`/api/sms-gateway/status`).then((r) => json<GatewayStatus>(r));
  },
};

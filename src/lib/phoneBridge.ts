// Self-hosted SMS Gateway for Android (Private Server mode) client — port of
// the original app's app/phone_bridge_client.py. Sends real SMS through the
// wife's phone/SIM instead of a paid cloud API. Base URL points at the
// gateway's public tunnel (the gateway itself runs locally on the home PC,
// per ROADMAP.md phase 3 — Vercel can only reach it through the tunnel).

const MESSAGES_PATH = "/api/3rdparty/v1/messages";
const DEVICES_PATH = "/api/3rdparty/v1/devices";
const ONLINE_THRESHOLD_MS = 15 * 60 * 1000;

function configured(): boolean {
  return !!(process.env.SMS_GATEWAY_BASE_URL && process.env.SMS_GATEWAY_USERNAME && process.env.SMS_GATEWAY_PASSWORD);
}

function authHeader(): Record<string, string> {
  const credentials = Buffer.from(`${process.env.SMS_GATEWAY_USERNAME}:${process.env.SMS_GATEWAY_PASSWORD}`).toString(
    "base64"
  );
  return { authorization: `Basic ${credentials}` };
}

/** The gateway needs E.164. Client phone numbers in the DB are entered as
 * plain Polish local numbers (e.g. "692142295") — assume Poland if no
 * country code is already present rather than migrating stored data.
 * Exported because the webhook route also needs it, to match an inbound
 * sender number against a client's phone. */
export function normalizePhone(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("48")) return `+${digits}`;
  return `+48${digits}`;
}

export type SendResult = { ok: true; messageId: string | null } | { ok: false; detail: string };

/** Sends a text message through the self-hosted SMS Gateway private server.
 * Never throws — callers persist the result to sms_log rather than treating
 * a failure as an exception, since a phone being offline is an expected,
 * recoverable state, not a bug. */
export async function sendSms(phone: string, text: string): Promise<SendResult> {
  if (!configured()) {
    return { ok: false, detail: "Bramka SMS nie jest jeszcze skonfigurowana." };
  }

  let res: Response;
  try {
    res = await fetch(`${process.env.SMS_GATEWAY_BASE_URL}${MESSAGES_PATH}`, {
      method: "POST",
      headers: { ...authHeader(), "content-type": "application/json" },
      body: JSON.stringify({
        textMessage: { text },
        phoneNumbers: [normalizePhone(phone)],
        withDeliveryReport: true,
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (e) {
    return { ok: false, detail: `Nie udało się połączyć z bramką SMS: ${(e as Error).message}` };
  }

  if (!res.ok) {
    return { ok: false, detail: `Bramka SMS zwróciła błąd (${res.status}): ${await res.text()}` };
  }
  const data = await res.json();
  return { ok: true, messageId: data.id ?? null };
}

export type DeviceStatus = { configured: boolean; online: boolean; lastSeen: string | null };

/** Whether the wife's phone is currently reachable — best-effort read of the
 * gateway's own device list, not a guarantee (a phone can go offline seconds
 * after this check). lastSeen is returned even when online is false so the
 * UI can show "last seen at ..." instead of a bare no. */
export async function getDeviceStatus(): Promise<DeviceStatus> {
  if (!configured()) return { configured: false, online: false, lastSeen: null };

  let res: Response;
  try {
    res = await fetch(`${process.env.SMS_GATEWAY_BASE_URL}${DEVICES_PATH}`, {
      headers: authHeader(),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    return { configured: true, online: false, lastSeen: null };
  }
  if (!res.ok) return { configured: true, online: false, lastSeen: null };

  const devices = await res.json();
  if (!devices?.length || !devices[0].lastSeen) {
    return { configured: true, online: false, lastSeen: null };
  }

  const lastSeen = new Date(devices[0].lastSeen);
  const online = Date.now() - lastSeen.getTime() < ONLINE_THRESHOLD_MS;
  return { configured: true, online, lastSeen: lastSeen.toISOString() };
}

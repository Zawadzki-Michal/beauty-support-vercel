// Receives inbound-SMS callbacks from the self-hosted SMS Gateway. Port of
// the original app's app/routers/sms_webhook.py. Deliberately NOT behind the
// login-gate proxy check — see src/proxy.ts, which allowlists this path —
// since the caller is the gateway server, not a logged-in browser session.
// Authenticity is verified per-request via HMAC signature instead.

import { NextRequest } from "next/server";
import crypto from "crypto";
import { getSupabase } from "@/lib/supabase";
import { normalizePhone } from "@/lib/phoneBridge";

const REPLAY_WINDOW_SECONDS = 5 * 60;

function verifySignature(rawBody: string, timestamp: string, signature: string): boolean {
  const secret = process.env.SMS_GATEWAY_WEBHOOK_SECRET;
  if (!secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody + timestamp)
    .digest("hex");
  // Guard length first - crypto.timingSafeEqual throws on mismatched buffer
  // lengths instead of returning false.
  if (expected.length !== signature.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

export async function POST(request: NextRequest) {
  // Raw text must be read before any JSON parsing - the HMAC is computed
  // over the exact bytes the gateway sent, not a re-serialized copy.
  const rawBody = await request.text();
  const signature = request.headers.get("x-signature") ?? "";
  const timestamp = request.headers.get("x-timestamp") ?? "";

  if (!process.env.SMS_GATEWAY_WEBHOOK_SECRET) {
    return Response.json({ error: "Webhook signing secret not configured" }, { status: 503 });
  }
  if (!signature || !timestamp) {
    return Response.json({ error: "Missing signature headers" }, { status: 401 });
  }
  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) {
    return Response.json({ error: "Invalid timestamp" }, { status: 401 });
  }
  if (Math.abs(Date.now() / 1000 - ts) > REPLAY_WINDOW_SECONDS) {
    return Response.json({ error: "Timestamp outside replay window" }, { status: 401 });
  }
  if (!verifySignature(rawBody, timestamp, signature)) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  const body = JSON.parse(rawBody);
  if (body.event !== "sms:received") {
    return Response.json({ ok: true, ignored: body.event });
  }

  const sender = body.payload?.sender;
  const message = body.payload?.message;
  if (!sender || message == null) {
    return Response.json({ error: "Missing sender/message in payload" }, { status: 400 });
  }

  const receivedAt = body.payload?.receivedAt ? new Date(body.payload.receivedAt) : new Date();
  const senderNormalized = normalizePhone(sender);

  const supabase = getSupabase();
  const { data: clients } = await supabase.from("client").select("id, phone");
  const matches = (clients ?? []).filter((c) => normalizePhone(c.phone) === senderNormalized);
  const clientId = matches.length === 1 ? matches[0].id : null;
  if (matches.length !== 1) {
    console.warn(
      matches.length === 0
        ? `Inbound SMS from unmatched phone ${senderNormalized}`
        : `Inbound SMS from ${senderNormalized} matches ${matches.length} clients - not attaching to any`
    );
  }

  const { error } = await supabase.from("sms_log").insert({
    appointment_id: null,
    client_id: clientId,
    direction: "inbound",
    kind: null,
    phone: sender,
    body: message,
    status: "received",
    gateway_message_id: body.payload?.messageId ?? null,
    error: null,
    created_at: receivedAt.toISOString(),
  });
  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({ ok: true });
}

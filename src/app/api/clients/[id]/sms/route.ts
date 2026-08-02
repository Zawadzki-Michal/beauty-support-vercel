// A free-text SMS to this client (a reply from the chat-style history), as
// opposed to the templated booking/confirmation sends in
// appointments/[id]/sms - kind stays null so the UI doesn't tag it with a
// template label.

import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { sendSms } from "@/lib/phoneBridge";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const text = (body.text ?? "").trim();
  if (!text) return Response.json({ error: "text is required" }, { status: 400 });

  const supabase = getSupabase();
  const { data: client, error: clientError } = await supabase.from("client").select("id, phone").eq("id", id).maybeSingle();
  if (clientError) return Response.json({ error: clientError.message }, { status: 500 });
  if (!client) return Response.json({ error: "Client not found" }, { status: 404 });

  const result = await sendSms(client.phone, text);
  await supabase.from("sms_log").insert({
    appointment_id: null,
    client_id: client.id,
    direction: "outbound",
    kind: null,
    phone: client.phone,
    body: text,
    status: result.ok ? "sent" : "failed",
    gateway_message_id: result.ok ? result.messageId : null,
    error: result.ok ? null : result.detail,
    created_at: new Date().toISOString(),
  });

  return Response.json({ ok: result.ok, detail: result.ok ? null : result.detail });
}

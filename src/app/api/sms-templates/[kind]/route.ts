import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { KINDS, validateBody, type SmsKind } from "@/lib/smsTemplates";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!KINDS.includes(kind as SmsKind)) {
    return Response.json({ error: "Unknown template kind" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const templateBody = (body.body ?? "").trim();
  if (!templateBody) return Response.json({ error: "body is required" }, { status: 400 });

  try {
    validateBody(templateBody);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }

  const supabase = getSupabase();
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("sms_template")
    .upsert({ kind, body: templateBody, updated_at: now }, { onConflict: "kind" });
  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ kind, body: templateBody, is_default: false });
}

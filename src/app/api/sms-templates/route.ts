import { getSupabase } from "@/lib/supabase";
import { DEFAULT_TEMPLATES, KINDS } from "@/lib/smsTemplates";

export async function GET() {
  const { data, error } = await getSupabase().from("sms_template").select("kind, body");
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const byKind = new Map((data ?? []).map((r) => [r.kind, r.body]));
  return Response.json(
    KINDS.map((kind) => ({
      kind,
      body: byKind.get(kind) ?? DEFAULT_TEMPLATES[kind],
      is_default: !byKind.has(kind),
    }))
  );
}

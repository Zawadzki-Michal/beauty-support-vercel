// Port of the original app's app/sms_templates.py.

import { getSupabase } from "@/lib/supabase";
import { utcToWarsawParts } from "@/lib/warsawTime";

const BUSINESS_NAME = "Anna Zawadzka Kosmetologia Estetyczna";

export const KINDS = ["booking", "confirmation"] as const;
export type SmsKind = (typeof KINDS)[number];

export const DEFAULT_TEMPLATES: Record<SmsKind, string> = {
  booking: "Twoja wizyta: {zabieg}, {data} o {godzina} - {firma}. Aby odwołać, zadzwoń lub napisz.",
  confirmation: "Jutro, {data} o {godzina} masz umówioną wizytę. Proszę o potwierdzenie - {firma}.",
};

const SAMPLE_VARS = { zabieg: "Manicure", data: "1 01.2027", godzina: "12:00", firma: BUSINESS_NAME };

function formatDate(parts: { day: number; month: number; year: number }): string {
  return `${parts.day} ${String(parts.month).padStart(2, "0")}.${parts.year}`;
}

function formatTime(parts: { hour: number; minute: number }): string {
  return `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;
}

function fillTemplate(body: string, vars: Record<string, string>): string {
  return body.replace(/\{(\w+)\}/g, (match, key: string) => {
    if (!(key in vars)) throw new PlaceholderError(key);
    return vars[key];
  });
}

class PlaceholderError extends Error {
  constructor(public placeholder: string) {
    super(`Unknown placeholder: {${placeholder}}`);
  }
}

/** The wife's saved override if she's edited this template, otherwise the
 * built-in default — a missing row is the normal, expected state. */
export async function getBody(kind: SmsKind): Promise<string> {
  const { data } = await getSupabase().from("sms_template").select("body").eq("kind", kind).maybeSingle();
  return data?.body ?? DEFAULT_TEMPLATES[kind];
}

/** Throws with a message safe to show the wife if the text uses a
 * placeholder we don't fill in (e.g. a typo'd {{zabeig}}). */
export function validateBody(templateBody: string): void {
  try {
    fillTemplate(templateBody, SAMPLE_VARS);
  } catch (e) {
    if (e instanceof PlaceholderError) {
      throw new Error(
        `Nieznany placeholder: {${e.placeholder}}. Dostępne: ${Object.keys(SAMPLE_VARS)
          .map((k) => `{${k}}`)
          .join(", ")}`
      );
    }
    throw e;
  }
}

export function render(
  kind: SmsKind,
  templateBody: string,
  treatment: { name: string },
  scheduledAtUtc: Date
): string {
  const local = utcToWarsawParts(scheduledAtUtc);
  return fillTemplate(templateBody, {
    zabieg: treatment.name,
    data: formatDate(local),
    godzina: formatTime(local),
    firma: BUSINESS_NAME,
  });
}

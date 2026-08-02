// Repairs Polish-text mojibake that came in with the legacy data migration.
// Root cause: at some point before the original pg_dump was taken, UTF-8
// bytes for Polish diacritics got misread as CP850 (DOS Western European)
// and re-saved as UTF-8 - "ciało" became "cia┼éo", "–" became "ÔÇô", etc.
// The fix is the exact reverse: re-encode the (currently correct-looking
// UTF-8, but semantically garbled) string as CP850 bytes, then decode those
// bytes as UTF-8 to recover the original text.
//
// Only touches values that actually look corrupted (box-drawing characters
// or the specific "ÔÇô" en-dash pattern never legitimately appear in this
// data), so it's safe to run across every row without a separate "was this
// migrated" flag.
//
// Usage:
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/fix-mojibake.mjs [--dry-run]

import { createClient } from "@supabase/supabase-js";
import iconv from "iconv-lite";

const DRY_RUN = process.argv.includes("--dry-run");

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

// Box-drawing block (diacritic corruption) or "Ô" (emoji/dash corruption -
// not a Polish letter, essentially never appears in legitimate text here).
const MOJIBAKE_RE = /[─-╿Ô]/;

function repair(value) {
  if (typeof value !== "string" || !MOJIBAKE_RE.test(value)) return value;
  const bytes = iconv.encode(value, "cp850");
  const fixed = bytes.toString("utf8");
  // Guard against making things worse: only accept the repair if it removed
  // every suspicious character (a string with mixed real/false corruption
  // markers isn't something this script is designed to attempt).
  return MOJIBAKE_RE.test(fixed) ? value : fixed;
}

const TARGETS = [
  { table: "client", columns: ["name", "notes"] },
  { table: "treatment_type", columns: ["name"] },
  { table: "appointment", columns: ["note"] },
  { table: "business_transaction", columns: ["category", "note"] },
  { table: "sms_log", columns: ["body"] },
  { table: "client_document", columns: ["document_type"] },
  { table: "document_template", columns: ["name"] },
  { table: "calendar_event_cache", columns: ["summary", "description"] },
];

async function main() {
  let totalChecked = 0;
  let totalFixed = 0;

  for (const { table, columns } of TARGETS) {
    const { data, error } = await supabase.from(table).select(["id", ...columns].join(","));
    if (error) {
      console.warn(`Skipping ${table}: ${error.message}`);
      continue;
    }

    for (const row of data ?? []) {
      totalChecked++;
      const update = {};
      for (const col of columns) {
        const original = row[col];
        const fixed = repair(original);
        if (fixed !== original) update[col] = fixed;
      }
      if (Object.keys(update).length === 0) continue;

      totalFixed++;
      console.log(`${table}#${row.id}:`, JSON.stringify(update));
      if (!DRY_RUN) {
        const { error: updateError } = await supabase.from(table).update(update).eq("id", row.id);
        if (updateError) throw new Error(`${table}#${row.id} update failed: ${updateError.message}`);
      }
    }
  }

  console.log(`\n${DRY_RUN ? "[dry run] " : ""}Checked ${totalChecked} rows, fixed ${totalFixed}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

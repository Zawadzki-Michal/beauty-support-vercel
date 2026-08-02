// One-off import of data from the original beauty-support (FastAPI/Postgres)
// pg_dump backup into this app's Supabase project. See ROADMAP.md "Gdzie
// kontynuować" for context.
//
// Only migrates tables with an equivalent Supabase schema already in place
// (client, treatment_type, appointment, business_transaction) - see ROADMAP
// for sms_log/chat/calendar_event_cache (no Supabase table yet) and
// client_document/document_template (need PDF bytes moved to Storage,
// handled separately).
//
// IDs are NOT preserved 1:1 - Supabase's identity columns auto-generate new
// ones, and this script keeps an in-memory old-id -> new-id map so foreign
// keys (appointment.client_id, appointment.treatment_type_id) stay correct.
// This avoids fighting Postgres's OVERRIDING SYSTEM VALUE through the
// PostgREST API, which the JS client has no way to express.
//
// Usage:
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/migrate-legacy-dump.mjs <path-to-dump.sql>

import { createClient } from "@supabase/supabase-js";
import fs from "fs";

const DUMP_PATH = process.argv[2];
if (!DUMP_PATH) {
  console.error("Usage: node migrate-legacy-dump.mjs <path-to-dump.sql>");
  process.exit(1);
}

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars first.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

function unescapeCopyField(raw) {
  if (raw === "\\N") return null;
  return raw.replace(/\\t/g, "\t").replace(/\\n/g, "\n").replace(/\\r/g, "\r").replace(/\\\\/g, "\\");
}

function parseCopyBlock(dumpText, tableName) {
  const headerRe = new RegExp(`COPY public\\.${tableName} \\(([^)]+)\\) FROM stdin;\\n`);
  const m = dumpText.match(headerRe);
  if (!m) return { columns: [], rows: [] };
  const columns = m[1].split(",").map((c) => c.trim());
  const start = m.index + m[0].length;
  const end = dumpText.indexOf("\n\\.\n", start);
  const body = dumpText.slice(start, end);
  const rows = body
    .split("\n")
    .filter((l) => l.length > 0)
    .map((line) => {
      const fields = line.split("\t").map(unescapeCopyField);
      const obj = {};
      columns.forEach((c, i) => (obj[c] = fields[i]));
      return obj;
    });
  return { columns, rows };
}

async function insertOne(table, row) {
  const { data, error } = await supabase.from(table).insert(row).select("id").single();
  if (error) throw new Error(`${table} insert failed: ${error.message} | row=${JSON.stringify(row)}`);
  return data.id;
}

async function main() {
  // pg_dump run on Windows (scripts/backup_db.ps1) writes CRLF line endings
  // plus a UTF-8 BOM - normalize both before the line-oriented COPY parsing.
  const dumpText = fs.readFileSync(DUMP_PATH, "utf8").replace(/^﻿/, "").replace(/\r\n/g, "\n");

  const clientRows = parseCopyBlock(dumpText, "client").rows;
  const treatmentRows = parseCopyBlock(dumpText, "treatment_type").rows;
  const appointmentRows = parseCopyBlock(dumpText, "appointment").rows;
  const transactionRows = parseCopyBlock(dumpText, "business_transaction").rows;

  console.log(
    `Parsed from dump: ${clientRows.length} clients, ${treatmentRows.length} treatment types, ` +
      `${appointmentRows.length} appointments, ${transactionRows.length} business transactions`
  );

  const clientIdMap = new Map();
  for (const row of clientRows) {
    const { id: oldId, ...rest } = row;
    rest.has_whatsapp = rest.has_whatsapp === "t";
    const newId = await insertOne("client", rest);
    clientIdMap.set(oldId, newId);
  }
  console.log(`Inserted ${clientIdMap.size}/${clientRows.length} clients`);

  const treatmentIdMap = new Map();
  for (const row of treatmentRows) {
    const { id: oldId, ...rest } = row;
    rest.active = rest.active === "t";
    rest.duration_minutes = Number(rest.duration_minutes);
    const newId = await insertOne("treatment_type", rest);
    treatmentIdMap.set(oldId, newId);
  }
  console.log(`Inserted ${treatmentIdMap.size}/${treatmentRows.length} treatment types`);

  let apptCount = 0;
  for (const row of appointmentRows) {
    const { id: oldId, client_id, treatment_type_id, ...rest } = row;
    const newClientId = clientIdMap.get(client_id);
    const newTreatmentId = treatmentIdMap.get(treatment_type_id);
    if (!newClientId || !newTreatmentId) {
      console.warn(
        `SKIPPING appointment old_id=${oldId}: no mapping for client_id=${client_id} or treatment_type_id=${treatment_type_id}`
      );
      continue;
    }
    await insertOne("appointment", { ...rest, client_id: newClientId, treatment_type_id: newTreatmentId });
    apptCount++;
  }
  console.log(`Inserted ${apptCount}/${appointmentRows.length} appointments`);

  let txCount = 0;
  for (const row of transactionRows) {
    const { id: oldId, ...rest } = row;
    await insertOne("business_transaction", rest);
    txCount++;
  }
  console.log(`Inserted ${txCount}/${transactionRows.length} business transactions`);

  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

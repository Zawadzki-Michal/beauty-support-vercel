// Migrates historical sms_log rows from the legacy pg_dump. Requires
// remapping both client_id and appointment_id to their new auto-generated
// ids - client_id via phone number (stable, preserved verbatim by the main
// migration), appointment_id via the (client, treatment, scheduled_at)
// triple, since no old->new appointment id mapping was persisted anywhere
// after the main migration ran.
//
// calendar_event_cache (146 rows, the old read-only Google Calendar import
// snapshot) is deliberately NOT migrated here - it's superseded by the new
// pull/import feature (see ROADMAP.md), which imports live from Google
// Calendar rather than replaying a stale one-time snapshot.
//
// Usage:
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/migrate-sms-log.mjs <path-to-dump.sql>

import { createClient } from "@supabase/supabase-js";
import fs from "fs";

const DUMP_PATH = process.argv[2];
if (!DUMP_PATH) {
  console.error("Usage: node migrate-sms-log.mjs <path-to-dump.sql>");
  process.exit(1);
}

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

function unescapeCopyField(raw) {
  if (raw === "\\N") return null;
  return raw.replace(/\\t/g, "\t").replace(/\\n/g, "\n").replace(/\\r/g, "\r").replace(/\\\\/g, "\\");
}

function parseCopyBlock(dumpText, tableName) {
  const headerRe = new RegExp(`COPY public\\.${tableName} \\(([^)]+)\\) FROM stdin;\n`);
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

async function main() {
  const dumpText = fs.readFileSync(DUMP_PATH, "utf8").replace(/^﻿/, "").replace(/\r\n/g, "\n");

  const smsRows = parseCopyBlock(dumpText, "sms_log").rows;
  const oldClients = parseCopyBlock(dumpText, "client").rows;
  const oldAppointments = parseCopyBlock(dumpText, "appointment").rows;
  console.log(`Parsed ${smsRows.length} sms_log rows from dump`);

  const { data: newClients, error: cErr } = await supabase.from("client").select("id, phone");
  if (cErr) throw new Error(cErr.message);
  const phoneToNewClientId = new Map(newClients.map((c) => [c.phone, c.id]));
  const oldClientIdToNewClientId = new Map(
    oldClients.map((c) => [c.id, phoneToNewClientId.get(c.phone)]).filter(([, v]) => v)
  );

  const { data: newAppointments, error: aErr } = await supabase
    .from("appointment")
    .select("id, client_id, treatment_type_id, scheduled_at");
  if (aErr) throw new Error(aErr.message);
  // Key: `${new_client_id}|${new_treatment_type_id}|${scheduled_at_iso}` -
  // both sides normalized through Date/toISOString since Supabase returns
  // "+00:00" offsets while JS produces ".000Z" for the same instant.
  const newApptByKey = new Map(
    newAppointments.map((a) => [`${a.client_id}|${a.treatment_type_id}|${new Date(a.scheduled_at).toISOString()}`, a.id])
  );

  const { data: newTreatments, error: tErr } = await supabase.from("treatment_type").select("id, name, price_pln, duration_minutes");
  if (tErr) throw new Error(tErr.message);
  const oldTreatments = parseCopyBlock(dumpText, "treatment_type").rows;
  // price_pln comes back from Supabase as a number (e.g. 0) but as a
  // COPY-format string from the dump (e.g. "0.00") - normalize both through
  // Number() so the composite key actually matches.
  const treatmentKey = (name, price, duration) => `${name}|${Number(price)}|${Number(duration)}`;
  const treatmentKeyToNewId = new Map(
    newTreatments.map((t) => [treatmentKey(t.name, t.price_pln, t.duration_minutes), t.id])
  );
  const oldTreatmentIdToNewId = new Map(
    oldTreatments
      .map((t) => [t.id, treatmentKeyToNewId.get(treatmentKey(t.name, t.price_pln, t.duration_minutes))])
      .filter(([, v]) => v)
  );

  const oldApptById = new Map(oldAppointments.map((a) => [a.id, a]));

  function resolveNewAppointmentId(oldApptId) {
    if (!oldApptId) return null;
    const oldAppt = oldApptById.get(oldApptId);
    if (!oldAppt) return null;
    const newClientId = oldClientIdToNewClientId.get(oldAppt.client_id);
    const newTreatmentId = oldTreatmentIdToNewId.get(oldAppt.treatment_type_id);
    if (!newClientId || !newTreatmentId) return null;
    const scheduledAtIso = new Date(oldAppt.scheduled_at).toISOString();
    return newApptByKey.get(`${newClientId}|${newTreatmentId}|${scheduledAtIso}`) ?? null;
  }

  let migrated = 0;
  let skipped = 0;
  for (const row of smsRows) {
    const newClientId = row.client_id ? oldClientIdToNewClientId.get(row.client_id) : null;
    const newApptId = resolveNewAppointmentId(row.appointment_id);
    if (!newClientId && !newApptId) {
      skipped++;
      continue;
    }
    const { error } = await supabase.from("sms_log").insert({
      appointment_id: newApptId,
      client_id: newClientId,
      direction: row.direction,
      kind: row.kind,
      phone: row.phone,
      body: row.body,
      status: row.status,
      gateway_message_id: row.gateway_message_id,
      error: row.error,
      created_at: row.created_at,
    });
    if (error) throw new Error(`sms_log old_id=${row.id} insert failed: ${error.message}`);
    migrated++;
  }
  console.log(`Migrated ${migrated}/${smsRows.length} sms_log rows (skipped ${skipped} with no resolvable client/appointment)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

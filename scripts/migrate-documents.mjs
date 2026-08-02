// Migrates document_template and client_document from the legacy pg_dump
// into Supabase Storage + the new schema. Unlike the main data migration,
// these tables store PDF/image bytes as bytea (`\x<hex>` in COPY format)
// instead of plain columns, so bytes need extracting and uploading to
// Storage rather than a straight row copy - see ROADMAP.md 0003_documents.sql
// comment for why (Storage instead of LargeBinary in Postgres).
//
// Usage:
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/migrate-documents.mjs <path-to-dump.sql>

import { createClient } from "@supabase/supabase-js";
import fs from "fs";

const DUMP_PATH = process.argv[2];
if (!DUMP_PATH) {
  console.error("Usage: node migrate-documents.mjs <path-to-dump.sql>");
  process.exit(1);
}

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const BUCKET = "documents";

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

function hexBytea(field) {
  // Postgres COPY hex-format bytea: "\x<hex...>" (the leading backslash
  // already survived unescapeCopyField's \\ -> \ pass).
  const hex = field.replace(/^\\x/, "");
  return Buffer.from(hex, "hex");
}

async function main() {
  const dumpText = fs.readFileSync(DUMP_PATH, "utf8").replace(/^﻿/, "").replace(/\r\n/g, "\n");

  const templateRows = parseCopyBlock(dumpText, "document_template").rows;
  const clientDocRows = parseCopyBlock(dumpText, "client_document").rows;
  const oldClients = parseCopyBlock(dumpText, "client").rows;

  console.log(`Parsed: ${templateRows.length} templates, ${clientDocRows.length} client documents`);

  // Old client_id -> new client_id, via phone number (preserved verbatim by
  // the main data migration) rather than assuming insertion order.
  const { data: newClients, error: clientsErr } = await supabase.from("client").select("id, phone");
  if (clientsErr) throw new Error(clientsErr.message);
  const phoneToNewId = new Map(newClients.map((c) => [c.phone, c.id]));
  const oldIdToNewId = new Map();
  for (const row of oldClients) {
    const newId = phoneToNewId.get(row.phone);
    if (newId) oldIdToNewId.set(row.id, newId);
  }

  const templateIdMap = new Map();
  for (const row of templateRows) {
    const bytes = hexBytea(row.pdf_data);
    const storagePath = `templates/${crypto.randomUUID()}.pdf`;
    const { error: uploadErr } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, bytes, { contentType: "application/pdf" });
    if (uploadErr) throw new Error(`template ${row.id} upload failed: ${uploadErr.message}`);

    const { data, error } = await supabase
      .from("document_template")
      .insert({ name: row.name, storage_path: storagePath, uploaded_at: row.uploaded_at })
      .select("id")
      .single();
    if (error) throw new Error(`template ${row.id} insert failed: ${error.message}`);
    templateIdMap.set(row.id, data.id);
  }
  console.log(`Migrated ${templateIdMap.size}/${templateRows.length} document templates`);

  let clientDocCount = 0;
  for (const row of clientDocRows) {
    const newClientId = oldIdToNewId.get(row.client_id);
    if (!newClientId) {
      console.warn(`SKIPPING client_document old_id=${row.id}: no matching new client for old client_id=${row.client_id}`);
      continue;
    }
    const pdfBytes = hexBytea(row.pdf_data);
    const sigBytes = hexBytea(row.signature_image);
    const docPath = `clients/${newClientId}/${crypto.randomUUID()}.pdf`;
    const sigPath = `clients/${newClientId}/${crypto.randomUUID()}-signature.png`;

    const [{ error: docErr }, { error: sigErr }] = await Promise.all([
      supabase.storage.from(BUCKET).upload(docPath, pdfBytes, { contentType: "application/pdf" }),
      supabase.storage.from(BUCKET).upload(sigPath, sigBytes, { contentType: "image/png" }),
    ]);
    if (docErr) throw new Error(`client_document ${row.id} pdf upload failed: ${docErr.message}`);
    if (sigErr) throw new Error(`client_document ${row.id} signature upload failed: ${sigErr.message}`);

    const { error } = await supabase.from("client_document").insert({
      client_id: newClientId,
      document_type: row.document_type,
      storage_path: docPath,
      signature_storage_path: sigPath,
      signed_at: row.signed_at,
    });
    if (error) throw new Error(`client_document ${row.id} insert failed: ${error.message}`);
    clientDocCount++;
  }
  console.log(`Migrated ${clientDocCount}/${clientDocRows.length} client documents`);
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

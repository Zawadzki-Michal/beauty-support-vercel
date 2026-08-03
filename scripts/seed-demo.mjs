// Seeds a demo Supabase project with realistic-but-fake data, so the app can
// be screenshotted for a portfolio site without ever exposing real client
// PII. Run against a SEPARATE Supabase project (same schema, migrated the
// same way as production - see supabase/migrations/) - never against the
// real production project. See ROADMAP.md section 6.
//
// Usage:
//   SUPABASE_URL=<demo-project-url> SUPABASE_SERVICE_ROLE_KEY=<demo-project-key> node scripts/seed-demo.mjs

import { createClient } from "@supabase/supabase-js";
import { deflateSync } from "node:zlib";

const SUPABASE_URL = process.env.SUPABASE_URL;
if (SUPABASE_URL && SUPABASE_URL.includes("setbnspzdffgmfxixfpw")) {
  console.error("Refusing to run: SUPABASE_URL points at the production project. Point this at the demo project instead.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const FIRST_NAMES = [
  "Anna", "Maria", "Katarzyna", "Magdalena", "Agnieszka", "Ewa", "Joanna", "Aleksandra",
  "Natalia", "Barbara", "Monika", "Karolina", "Beata", "Justyna", "Dorota", "Paulina",
  "Wiktoria", "Julia", "Zofia", "Klaudia",
];
const LAST_NAMES = [
  "Nowak", "Kowalska", "Wiśniewska", "Wójcik", "Kowalczyk", "Kamińska", "Lewandowska",
  "Zielińska", "Szymańska", "Woźniak", "Dąbrowska", "Kozłowska", "Jankowska", "Mazur",
  "Kwiatkowska", "Wojciechowska", "Krawczyk", "Piotrowska", "Grabowska", "Pawłowska",
];

const TREATMENTS = [
  { name: "Manicure hybrydowy", price_pln: 90, duration_minutes: 60 },
  { name: "Pedicure klasyczny", price_pln: 110, duration_minutes: 75 },
  { name: "Henna brwi i rzęs", price_pln: 60, duration_minutes: 30 },
  { name: "Mikropunktura — twarz", price_pln: 350, duration_minutes: 60 },
  { name: "Peeling kawitacyjny", price_pln: 150, duration_minutes: 45 },
  { name: "Masaż relaksacyjny twarzy", price_pln: 120, duration_minutes: 40 },
  { name: "Laminacja brwi", price_pln: 80, duration_minutes: 45 },
  { name: "Depilacja woskiem — nogi", price_pln: 100, duration_minutes: 50 },
];

const EXPENSE_CATEGORIES = ["materiały", "wynajem", "kosmetyki", "pralnia"];
const INCOME_CATEGORIES = ["sprzedaż produktu", "napiwek"];

const PRODUCTS = [
  { name: "Krem nawilżający SPF 30", cost_pln: 25, price_pln: 65, quantity: 12 },
  { name: "Baza pod paznokcie", cost_pln: 15, price_pln: 40, quantity: 20 },
  { name: "Olejek do skórek", cost_pln: 8, price_pln: 25, quantity: 30 },
  { name: "Serum do rzęs", cost_pln: 30, price_pln: 90, quantity: 8 },
  { name: "Peeling do stóp", cost_pln: 12, price_pln: 35, quantity: 15 },
];

const VOUCHER_DESCRIPTIONS = [
  "Karnet 5x manicure hybrydowy",
  "Pakiet powitalny — twarz",
  "Karnet VIP — zabiegi na ciało",
  "Bon prezentowy",
];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick(arr) {
  return arr[randInt(0, arr.length - 1)];
}
function fakePhone() {
  return `+48 5${randInt(10, 99)} ${randInt(100, 999)} ${randInt(100, 999)}`;
}
function isoDaysFromNow(days, hour, minute) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

// --- tiny dependency-free PNG encoder (solid color w/ a soft vertical
// gradient), so client-photo rows point at real, downloadable images
// instead of dangling storage paths. Not meant to look real - just to
// render as a photo in the gallery UI for screenshots.
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}
function placeholderPng(width, height, [r, g, b]) {
  const rowBytes = width * 3 + 1;
  const raw = Buffer.alloc(rowBytes * height);
  for (let y = 0; y < height; y++) {
    const fade = 1 - (y / height) * 0.25;
    const rowStart = y * rowBytes;
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 3;
      raw[px] = Math.round(r * fade);
      raw[px + 1] = Math.round(g * fade);
      raw[px + 2] = Math.round(b * fade);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: truecolor
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

async function main() {
  console.log(`Seeding demo data into ${SUPABASE_URL} ...`);

  // --- treatment types ---
  const treatmentIds = [];
  for (const t of TREATMENTS) {
    const { data, error } = await supabase.from("treatment_type").insert({ ...t, active: true }).select("id").single();
    if (error) throw new Error(`treatment_type insert failed: ${error.message}`);
    treatmentIds.push(data.id);
  }
  console.log(`Inserted ${treatmentIds.length} treatment types`);

  // --- clients ---
  const usedNames = new Set();
  const clients = [];
  while (clients.length < 18) {
    const name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    if (usedNames.has(name)) continue;
    usedNames.add(name);
    const { data, error } = await supabase
      .from("client")
      .insert({
        name,
        phone: fakePhone(),
        has_whatsapp: Math.random() > 0.5,
        preferred_channel: pick(["sms", "whatsapp"]),
        notes: Math.random() > 0.7 ? "Stała klientka" : null,
      })
      .select("id")
      .single();
    if (error) throw new Error(`client insert failed: ${error.message}`);
    clients.push({ id: data.id, name });
  }
  const clientIds = clients.map((c) => c.id);
  console.log(`Inserted ${clients.length} clients`);

  // --- appointments: spread from 21 days ago to 21 days ahead ---
  const completedByClient = new Map();
  let appointmentCount = 0;
  for (let day = -21; day <= 21; day++) {
    const apptsToday = randInt(0, 3);
    for (let i = 0; i < apptsToday; i++) {
      const hour = randInt(9, 17);
      const minute = pick([0, 15, 30, 45]);
      const scheduledAt = isoDaysFromNow(day, hour, minute);
      const isPast = day < 0;
      const status = isPast ? pick(["completed", "completed", "completed", "no_show", "cancelled"]) : pick(["scheduled", "confirmed"]);
      const clientId = pick(clientIds);
      const treatmentId = pick(treatmentIds);
      const treatment = TREATMENTS[treatmentIds.indexOf(treatmentId)];

      const { data, error } = await supabase
        .from("appointment")
        .insert({
          client_id: clientId,
          treatment_type_id: treatmentId,
          scheduled_at: scheduledAt,
          status,
          price_charged_pln: status === "completed" ? treatment.price_pln : null,
        })
        .select("id")
        .single();
      if (error) throw new Error(`appointment insert failed: ${error.message}`);
      appointmentCount++;

      if (status === "completed") {
        const list = completedByClient.get(clientId) ?? [];
        list.push({ id: data.id, price_pln: treatment.price_pln });
        completedByClient.set(clientId, list);
      }
    }
  }
  console.log(`Inserted ${appointmentCount} appointments`);

  // --- business transactions ---
  let txCount = 0;
  for (let day = -30; day <= 0; day += randInt(2, 5)) {
    const kind = Math.random() > 0.3 ? "expense" : "income";
    const { error } = await supabase.from("business_transaction").insert({
      kind,
      amount_pln: kind === "expense" ? randInt(20, 300) : randInt(10, 100),
      category: kind === "expense" ? pick(EXPENSE_CATEGORIES) : pick(INCOME_CATEGORIES),
      note: null,
      ts: isoDaysFromNow(day, randInt(9, 18), 0),
    });
    if (error) throw new Error(`business_transaction insert failed: ${error.message}`);
    txCount++;
  }
  console.log(`Inserted ${txCount} business transactions`);

  // --- products + product sales ---
  const products = [];
  for (const p of PRODUCTS) {
    const { data, error } = await supabase.from("product").insert({ ...p, active: true }).select("id, cost_pln, price_pln").single();
    if (error) throw new Error(`product insert failed: ${error.message}`);
    products.push({ id: data.id, cost_pln: data.cost_pln, price_pln: data.price_pln, sold: 0 });
  }
  // Make one product visibly low on stock, since the UI flags it.
  await supabase.from("product").update({ quantity: 1 }).eq("id", products[products.length - 1].id);
  console.log(`Inserted ${products.length} products`);

  let saleCount = 0;
  for (let day = -30; day <= 0; day += randInt(2, 6)) {
    const product = pick(products);
    const quantity = randInt(1, 2);
    const { error } = await supabase.from("product_sale").insert({
      product_id: product.id,
      client_id: Math.random() > 0.2 ? pick(clientIds) : null,
      quantity,
      price_charged_pln: product.price_pln,
      cost_pln_at_sale: product.cost_pln,
      sold_at: isoDaysFromNow(day, randInt(9, 18), 0),
    });
    if (error) throw new Error(`product_sale insert failed: ${error.message}`);
    product.sold += quantity;
    saleCount++;
  }
  console.log(`Inserted ${saleCount} product sales`);

  // --- vouchers + redemptions ---
  let voucherCount = 0;
  let redemptionCount = 0;
  const voucherClients = clients.slice(0, 5);
  for (const client of voucherClients) {
    const amountTotal = pick([300, 400, 500, 600, 800, 1000]);
    const purchasedDaysAgo = randInt(10, 45);
    const { data: voucher, error: voucherError } = await supabase
      .from("client_voucher")
      .insert({
        client_id: client.id,
        description: pick(VOUCHER_DESCRIPTIONS),
        amount_total_pln: amountTotal,
        amount_remaining_pln: amountTotal,
        purchased_at: isoDaysFromNow(-purchasedDaysAgo, randInt(9, 18), 0),
      })
      .select("id")
      .single();
    if (voucherError) throw new Error(`client_voucher insert failed: ${voucherError.message}`);
    voucherCount++;

    let remaining = amountTotal;
    const completedAppts = completedByClient.get(client.id) ?? [];
    const redemptions = randInt(1, Math.min(3, completedAppts.length || 1));
    for (let i = 0; i < redemptions && remaining > 0; i++) {
      const appt = completedAppts[i];
      const amount = Math.min(remaining, appt ? appt.price_pln : randInt(50, 150));
      remaining -= amount;

      const { error: redemptionError } = await supabase.from("voucher_redemption").insert({
        voucher_id: voucher.id,
        appointment_id: appt ? appt.id : null,
        amount_pln: amount,
        redeemed_at: isoDaysFromNow(-randInt(1, purchasedDaysAgo), randInt(9, 18), 0),
      });
      if (redemptionError) throw new Error(`voucher_redemption insert failed: ${redemptionError.message}`);
      redemptionCount++;

      if (appt) {
        await supabase.from("appointment").update({ paid_via_voucher_id: voucher.id }).eq("id", appt.id);
      }
    }
    await supabase.from("client_voucher").update({ amount_remaining_pln: remaining }).eq("id", voucher.id);
  }
  console.log(`Inserted ${voucherCount} vouchers with ${redemptionCount} redemptions`);

  // --- before/after photos ---
  const PHOTO_COLORS = {
    before: [196, 168, 150],
    after: [232, 210, 196],
  };
  let photoCount = 0;
  const photoClients = clients.slice(5, 11);
  for (const client of photoClients) {
    const completedAppts = completedByClient.get(client.id) ?? [];
    const appt = completedAppts[0] ?? null;
    for (const kind of ["before", "after"]) {
      const png = placeholderPng(480, 480, PHOTO_COLORS[kind]);
      const storagePath = `clients/${client.id}/${kind}-${crypto.randomUUID()}.png`;
      const { error: uploadError } = await supabase.storage
        .from("client-photos")
        .upload(storagePath, png, { contentType: "image/png" });
      if (uploadError) throw new Error(`client-photos upload failed: ${uploadError.message}`);

      const { error } = await supabase.from("client_photo").insert({
        client_id: client.id,
        appointment_id: appt ? appt.id : null,
        kind,
        storage_path: storagePath,
        content_type: "image/png",
        caption: kind === "before" ? "Przed zabiegiem" : "Po zabiegu",
      });
      if (error) throw new Error(`client_photo insert failed: ${error.message}`);
      photoCount++;
    }
  }
  console.log(`Inserted ${photoCount} client photos`);

  console.log("Done. Demo data seeded.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

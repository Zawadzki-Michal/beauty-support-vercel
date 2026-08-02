// Seeds a demo Supabase project with realistic-but-fake data, so the app can
// be screenshotted for a portfolio site without ever exposing real client
// PII. Run against a SEPARATE Supabase project (same schema, migrated the
// same way as production - see supabase/migrations/) - never against the
// real production project. See ROADMAP.md section 6.
//
// Usage:
//   SUPABASE_URL=<demo-project-url> SUPABASE_SERVICE_ROLE_KEY=<demo-project-key> node scripts/seed-demo.mjs

import { createClient } from "@supabase/supabase-js";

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
  const clientIds = [];
  while (clientIds.length < 18) {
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
    clientIds.push(data.id);
  }
  console.log(`Inserted ${clientIds.length} clients`);

  // --- appointments: spread from 21 days ago to 21 days ahead ---
  let appointmentCount = 0;
  for (let day = -21; day <= 21; day++) {
    const apptsToday = randInt(0, 3);
    for (let i = 0; i < apptsToday; i++) {
      const hour = randInt(9, 17);
      const minute = pick([0, 15, 30, 45]);
      const scheduledAt = isoDaysFromNow(day, hour, minute);
      const isPast = day < 0;
      const status = isPast ? pick(["completed", "completed", "completed", "no_show", "cancelled"]) : pick(["scheduled", "confirmed"]);
      const treatmentId = pick(treatmentIds);
      const treatment = TREATMENTS[treatmentIds.indexOf(treatmentId)];

      const { error } = await supabase.from("appointment").insert({
        client_id: pick(clientIds),
        treatment_type_id: treatmentId,
        scheduled_at: scheduledAt,
        status,
        price_charged_pln: status === "completed" ? treatment.price_pln : null,
      });
      if (error) throw new Error(`appointment insert failed: ${error.message}`);
      appointmentCount++;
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

  console.log("Done. Demo data seeded.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

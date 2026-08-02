import { createClient } from "@supabase/supabase-js";

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

async function main() {
  for (const table of ["client", "treatment_type", "appointment", "business_transaction"]) {
    const { count, error } = await supabase.from(table).select("*", { count: "exact", head: true });
    if (error) throw error;
    console.log(`${table}: ${count} rows`);
  }

  const { data: clients } = await supabase.from("client").select("id,name,phone").order("id").limit(3);
  console.log("Sample clients:", JSON.stringify(clients));

  const { data: appts } = await supabase
    .from("appointment")
    .select("id,client_id,treatment_type_id,scheduled_at,status,client(name),treatment_type(name)")
    .order("id")
    .limit(3);
  console.log("Sample appointments with joins:", JSON.stringify(appts, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

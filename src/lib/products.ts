import { getSupabase } from "@/lib/supabase";

export type Product = {
  id: number;
  name: string;
  cost_pln: number;
  price_pln: number;
  quantity: number;
  low_stock_threshold: number;
  active: boolean;
  created_at: string;
};

export type ProductSale = {
  id: number;
  product_id: number;
  client_id: number | null;
  quantity: number;
  price_charged_pln: number;
  cost_pln_at_sale: number;
  sold_at: string;
  note: string | null;
};

export type ProductSaleWithNames = ProductSale & { product_name: string; client_name: string | null };

function toNumber(row: Record<string, unknown>, field: string): number {
  return Number(row[field]);
}

function productDict(row: Record<string, unknown>): Product {
  return {
    id: row.id as number,
    name: row.name as string,
    cost_pln: toNumber(row, "cost_pln"),
    price_pln: toNumber(row, "price_pln"),
    quantity: row.quantity as number,
    low_stock_threshold: row.low_stock_threshold as number,
    active: row.active as boolean,
    created_at: row.created_at as string,
  };
}

function saleDict(row: Record<string, unknown>): ProductSale {
  return {
    id: row.id as number,
    product_id: row.product_id as number,
    client_id: (row.client_id as number | null) ?? null,
    quantity: row.quantity as number,
    price_charged_pln: toNumber(row, "price_charged_pln"),
    cost_pln_at_sale: toNumber(row, "cost_pln_at_sale"),
    sold_at: row.sold_at as string,
    note: (row.note as string | null) ?? null,
  };
}

export async function listProducts(activeOnly = false) {
  let query = getSupabase().from("product").select("*").order("name", { ascending: true });
  if (activeOnly) query = query.eq("active", true);

  const { data, error } = await query;
  if (error) return { error };
  return { data: (data ?? []).map(productDict) };
}

export async function createProduct(
  name: string,
  costPln: number,
  pricePln: number,
  quantity: number,
  lowStockThreshold: number
): Promise<Product> {
  const { data, error } = await getSupabase()
    .from("product")
    .insert({ name, cost_pln: costPln, price_pln: pricePln, quantity, low_stock_threshold: lowStockThreshold })
    .select()
    .single();
  if (error) throw Object.assign(new Error(error.message), { status: 500 });
  return productDict(data);
}

export async function updateProduct(
  id: number,
  patch: {
    name?: string;
    cost_pln?: number;
    price_pln?: number;
    low_stock_threshold?: number;
    active?: boolean;
    restock_quantity?: number;
  }
): Promise<Product> {
  const supabase = getSupabase();
  const update: Record<string, unknown> = {};
  for (const field of ["name", "cost_pln", "price_pln", "low_stock_threshold", "active"] as const) {
    if (field in patch) update[field] = patch[field];
  }

  if (patch.restock_quantity) {
    const { data: current, error: fetchError } = await supabase
      .from("product")
      .select("quantity")
      .eq("id", id)
      .maybeSingle();
    if (fetchError) throw Object.assign(new Error(fetchError.message), { status: 500 });
    if (!current) throw Object.assign(new Error("Nie znaleziono produktu."), { status: 404 });
    update.quantity = (current.quantity as number) + patch.restock_quantity;
  }

  const { data, error } = await supabase.from("product").update(update).eq("id", id).select().maybeSingle();
  if (error) throw Object.assign(new Error(error.message), { status: 500 });
  if (!data) throw Object.assign(new Error("Nie znaleziono produktu."), { status: 404 });
  return productDict(data);
}

export async function deleteProduct(id: number) {
  const supabase = getSupabase();
  const { count } = await supabase.from("product_sale").select("id", { count: "exact", head: true }).eq("product_id", id);

  if (count && count > 0) {
    const { error } = await supabase.from("product").update({ active: false }).eq("id", id);
    if (error) return { error };
    return { data: { ok: true, deactivated: true } };
  }

  const { error } = await supabase.from("product").delete().eq("id", id);
  if (error) return { error };
  return { data: { ok: true } };
}

export async function recordSale(
  productId: number,
  clientId: number | null,
  quantity: number,
  priceChargedPln: number,
  note: string | null
): Promise<ProductSale> {
  const supabase = getSupabase();
  const { data: row } = await supabase.from("product").select("*").eq("id", productId).maybeSingle();
  if (!row) throw Object.assign(new Error("Nie znaleziono produktu."), { status: 404 });

  const product = productDict(row);
  if (quantity <= 0) throw Object.assign(new Error("Ilość musi być większa od zera."), { status: 400 });
  if (quantity > product.quantity) {
    throw Object.assign(new Error("Ilość przekracza dostępny stan magazynowy."), { status: 400 });
  }

  const { data: sale, error: saleError } = await supabase
    .from("product_sale")
    .insert({
      product_id: productId,
      client_id: clientId,
      quantity,
      price_charged_pln: priceChargedPln,
      cost_pln_at_sale: product.cost_pln,
      note,
    })
    .select()
    .single();
  if (saleError) throw Object.assign(new Error(saleError.message), { status: 500 });

  const { error: updateError } = await supabase
    .from("product")
    .update({ quantity: product.quantity - quantity })
    .eq("id", productId);
  if (updateError) throw Object.assign(new Error(updateError.message), { status: 500 });

  return saleDict(sale);
}

export async function listSalesForProduct(productId: number) {
  const { data, error } = await getSupabase()
    .from("product_sale")
    .select("*, client:client_id(name)")
    .eq("product_id", productId)
    .order("sold_at", { ascending: false });
  if (error) return { error };
  return {
    data: (data ?? []).map((row) => ({
      ...saleDict(row),
      client_name: (row.client as unknown as { name: string } | null)?.name ?? null,
    })),
  };
}

export async function listSalesForClient(clientId: number) {
  const { data, error } = await getSupabase()
    .from("product_sale")
    .select("*, product:product_id(name)")
    .eq("client_id", clientId)
    .order("sold_at", { ascending: false });
  if (error) return { error };
  return {
    data: (data ?? []).map((row) => ({
      ...saleDict(row),
      product_name: (row.product as unknown as { name: string } | null)?.name ?? "-",
    })),
  };
}

export type ProductReport = {
  revenue_pln: number;
  cost_pln: number;
  profit_pln: number;
  units_sold: number;
};

export async function getProductReport(startUtc: Date): Promise<{ data?: ProductReport; error?: { message: string } }> {
  const { data, error } = await getSupabase()
    .from("product_sale")
    .select("quantity, price_charged_pln, cost_pln_at_sale")
    .gte("sold_at", startUtc.toISOString());
  if (error) return { error };

  const rows = (data ?? []) as { quantity: number; price_charged_pln: number; cost_pln_at_sale: number }[];
  const revenue = rows.reduce((sum, r) => sum + Number(r.price_charged_pln) * r.quantity, 0);
  const cost = rows.reduce((sum, r) => sum + Number(r.cost_pln_at_sale) * r.quantity, 0);
  const unitsSold = rows.reduce((sum, r) => sum + r.quantity, 0);

  return { data: { revenue_pln: revenue, cost_pln: cost, profit_pln: revenue - cost, units_sold: unitsSold } };
}

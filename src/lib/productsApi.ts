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

export type ProductSaleWithClient = ProductSale & { client_name: string | null };
export type ProductSaleWithProduct = ProductSale & { product_name: string };

export type ProductReport = {
  revenue_pln: number;
  cost_pln: number;
  profit_pln: number;
  units_sold: number;
};

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body as T;
}

export const productsApi = {
  list(activeOnly?: boolean) {
    const qs = activeOnly ? "?active=true" : "";
    return fetch(`/api/products${qs}`).then((r) => json<Product[]>(r));
  },
  create(input: { name: string; cost_pln: number; price_pln: number; quantity: number; low_stock_threshold: number }) {
    return fetch("/api/products", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }).then((r) => json<Product>(r));
  },
  update(
    id: number,
    patch: Partial<{
      name: string;
      cost_pln: number;
      price_pln: number;
      low_stock_threshold: number;
      active: boolean;
      restock_quantity: number;
    }>
  ) {
    return fetch(`/api/products/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }).then((r) => json<Product>(r));
  },
  remove(id: number) {
    return fetch(`/api/products/${id}`, { method: "DELETE" }).then((r) => json<{ ok: boolean; deactivated?: boolean }>(r));
  },
  sell(id: number, input: { client_id?: number; quantity: number; price_charged_pln: number; note?: string }) {
    return fetch(`/api/products/${id}/sell`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }).then((r) => json<ProductSale>(r));
  },
  salesForProduct(id: number) {
    return fetch(`/api/products/${id}/sales`).then((r) => json<ProductSaleWithClient[]>(r));
  },
  salesForClient(clientId: number) {
    return fetch(`/api/clients/${clientId}/products`).then((r) => json<ProductSaleWithProduct[]>(r));
  },
  report(period: "today" | "week" | "month") {
    return fetch(`/api/products/report?period=${period}`).then((r) => json<ProductReport>(r));
  },
};

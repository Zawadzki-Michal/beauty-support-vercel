import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

import {
  createProduct,
  deleteProduct,
  getProductReport,
  listProducts,
  listSalesForClient,
  listSalesForProduct,
  recordSale,
  updateProduct,
} from "./products";

beforeEach(() => {
  vi.clearAllMocks();
});

const productRow = {
  id: 1,
  name: "Szampon",
  cost_pln: "20.00",
  price_pln: "40.00",
  quantity: 5,
  low_stock_threshold: 2,
  active: true,
  created_at: "2026-01-01",
};

describe("listProducts", () => {
  it("maps rows to numbers", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([productRow])));
    const result = await listProducts();
    expect(result).toEqual({
      data: [{ id: 1, name: "Szampon", cost_pln: 20, price_pln: 40, quantity: 5, low_stock_threshold: 2, active: true, created_at: "2026-01-01" }],
    });
  });

  it("filters to active products when activeOnly is set", async () => {
    const builder = makeQueryBuilder(ok([]));
    supabase.from.mockReturnValueOnce(builder);
    await listProducts(true);
    expect(builder.eq).toHaveBeenCalledWith("active", true);
  });

  it("returns the error on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    expect(await listProducts()).toEqual({ error: { message: "boom" } });
  });
});

describe("createProduct", () => {
  it("inserts the product", async () => {
    const builder = makeQueryBuilder(ok(productRow));
    supabase.from.mockReturnValueOnce(builder);

    const result = await createProduct("Szampon", 20, 40, 5, 2);

    expect(builder.insert).toHaveBeenCalledWith({
      name: "Szampon",
      cost_pln: 20,
      price_pln: 40,
      quantity: 5,
      low_stock_threshold: 2,
    });
    expect(result.price_pln).toBe(40);
  });

  it("throws a 500 on db failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("insert failed")));
    await expect(createProduct("Szampon", 20, 40, 5, 2)).rejects.toMatchObject({ message: "insert failed", status: 500 });
  });
});

describe("updateProduct", () => {
  it("updates simple fields without touching quantity", async () => {
    const builder = makeQueryBuilder(ok({ ...productRow, price_pln: "45.00" }));
    supabase.from.mockReturnValueOnce(builder);

    const result = await updateProduct(1, { price_pln: 45 });

    expect(builder.update).toHaveBeenCalledWith({ price_pln: 45 });
    expect(result.price_pln).toBe(45);
  });

  it("adds restock_quantity on top of the current quantity", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ quantity: 5 })));
    const builder = makeQueryBuilder(ok({ ...productRow, quantity: 15 }));
    supabase.from.mockReturnValueOnce(builder);

    const result = await updateProduct(1, { restock_quantity: 10 });

    expect(builder.update).toHaveBeenCalledWith({ quantity: 15 });
    expect(result.quantity).toBe(15);
  });

  it("throws 404 when restocking a product that doesn't exist", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    await expect(updateProduct(1, { restock_quantity: 10 })).rejects.toMatchObject({ status: 404 });
  });

  it("throws 404 when the update affects no row", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    await expect(updateProduct(1, { price_pln: 45 })).rejects.toMatchObject({ status: 404 });
  });
});

describe("deleteProduct", () => {
  it("hard-deletes a product with no sales history", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder({ data: null, error: null, count: 0 } as never));
    const deleteBuilder = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(deleteBuilder);

    const result = await deleteProduct(1);

    expect(deleteBuilder.delete).toHaveBeenCalled();
    expect(result).toEqual({ data: { ok: true } });
  });

  it("deactivates instead of deleting when sales exist", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder({ data: null, error: null, count: 3 } as never));
    const updateBuilder = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(updateBuilder);

    const result = await deleteProduct(1);

    expect(updateBuilder.update).toHaveBeenCalledWith({ active: false });
    expect(result).toEqual({ data: { ok: true, deactivated: true } });
  });
});

describe("recordSale", () => {
  it("throws 404 when the product doesn't exist", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    await expect(recordSale(1, null, 1, 40, null)).rejects.toMatchObject({ message: "Nie znaleziono produktu.", status: 404 });
  });

  it("rejects a non-positive quantity", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(productRow)));
    await expect(recordSale(1, null, 0, 40, null)).rejects.toMatchObject({
      message: "Ilość musi być większa od zera.",
      status: 400,
    });
  });

  it("rejects a quantity larger than stock", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(productRow)));
    await expect(recordSale(1, null, 10, 40, null)).rejects.toMatchObject({
      message: "Ilość przekracza dostępny stan magazynowy.",
      status: 400,
    });
  });

  it("inserts a sale and decrements stock", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(productRow)));
    const saleBuilder = makeQueryBuilder(
      ok({ id: 9, product_id: 1, client_id: 2, quantity: 2, price_charged_pln: "40.00", cost_pln_at_sale: "20.00", sold_at: "2026-01-02", note: null })
    );
    supabase.from.mockReturnValueOnce(saleBuilder);
    const productUpdateBuilder = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(productUpdateBuilder);

    const result = await recordSale(1, 2, 2, 40, null);

    expect(saleBuilder.insert).toHaveBeenCalledWith({
      product_id: 1,
      client_id: 2,
      quantity: 2,
      price_charged_pln: 40,
      cost_pln_at_sale: 20,
      note: null,
    });
    expect(productUpdateBuilder.update).toHaveBeenCalledWith({ quantity: 3 });
    expect(result).toEqual({
      id: 9,
      product_id: 1,
      client_id: 2,
      quantity: 2,
      price_charged_pln: 40,
      cost_pln_at_sale: 20,
      sold_at: "2026-01-02",
      note: null,
    });
  });

  it("throws a 500 when the sale insert fails", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(productRow)));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("insert failed")));
    await expect(recordSale(1, null, 1, 40, null)).rejects.toMatchObject({ message: "insert failed", status: 500 });
  });

  it("throws a 500 when the stock decrement fails", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(productRow)));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 9 })));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("update failed")));
    await expect(recordSale(1, null, 1, 40, null)).rejects.toMatchObject({ message: "update failed", status: 500 });
  });
});

describe("listSalesForProduct", () => {
  it("flattens the joined client name", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(
        ok([
          {
            id: 1,
            product_id: 1,
            client_id: 2,
            quantity: 1,
            price_charged_pln: 40,
            cost_pln_at_sale: 20,
            sold_at: "2026-01-01",
            note: null,
            client: { name: "Anna Nowak" },
          },
        ])
      )
    );
    const result = await listSalesForProduct(1);
    expect(result.data?.[0]).toMatchObject({ client_name: "Anna Nowak" });
  });

  it("returns the error on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    expect(await listSalesForProduct(1)).toEqual({ error: { message: "boom" } });
  });
});

describe("listSalesForClient", () => {
  it("flattens the joined product name", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(
        ok([
          {
            id: 1,
            product_id: 1,
            client_id: 2,
            quantity: 1,
            price_charged_pln: 40,
            cost_pln_at_sale: 20,
            sold_at: "2026-01-01",
            note: null,
            product: { name: "Szampon" },
          },
        ])
      )
    );
    const result = await listSalesForClient(2);
    expect(result.data?.[0]).toMatchObject({ product_name: "Szampon" });
  });

  it("returns the error on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    expect(await listSalesForClient(2)).toEqual({ error: { message: "boom" } });
  });
});

describe("getProductReport", () => {
  it("aggregates revenue, cost, profit, and units sold", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(
        ok([
          { quantity: 2, price_charged_pln: 40, cost_pln_at_sale: 20 },
          { quantity: 1, price_charged_pln: 30, cost_pln_at_sale: 15 },
        ])
      )
    );
    const result = await getProductReport(new Date("2026-01-01"));
    expect(result).toEqual({ data: { revenue_pln: 110, cost_pln: 55, profit_pln: 55, units_sold: 3 } });
  });

  it("returns the error on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    expect(await getProductReport(new Date())).toEqual({ error: { message: "boom" } });
  });
});

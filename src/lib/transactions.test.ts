import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

import { createTransaction, deleteTransaction, listTransactions } from "./transactions";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("listTransactions", () => {
  it("filters by kind and orders by ts descending", async () => {
    const builder = makeQueryBuilder(ok([{ id: "1", kind: "income", amount_pln: 10 }]));
    supabase.from.mockReturnValueOnce(builder);

    const result = await listTransactions("income", "today");

    expect(supabase.from).toHaveBeenCalledWith("business_transaction");
    expect(builder.eq).toHaveBeenCalledWith("kind", "income");
    expect(builder.gte).toHaveBeenCalledWith("ts", expect.any(String));
    expect(builder.order).toHaveBeenCalledWith("ts", { ascending: false });
    expect(result).toEqual({ data: [{ id: "1", kind: "income", amount_pln: 10 }], error: null });
  });

  it("propagates a db error result", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const result = await listTransactions("expense", "week");
    expect(result).toEqual({ data: null, error: { message: "boom" } });
  });
});

describe("createTransaction", () => {
  it("rejects when amount_pln is missing", async () => {
    await expect(createTransaction("income", { category: "usługa" })).rejects.toMatchObject({
      message: "amount_pln and category are required",
      status: 400,
    });
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("rejects when category is missing", async () => {
    await expect(createTransaction("income", { amount_pln: 100 })).rejects.toMatchObject({
      message: "amount_pln and category are required",
      status: 400,
    });
  });

  it("rejects when amount_pln is null", async () => {
    await expect(createTransaction("income", { amount_pln: undefined, category: "x" })).rejects.toMatchObject({
      status: 400,
    });
  });

  it("normalizes category (trim + lowercase) and defaults note to null", async () => {
    const builder = makeQueryBuilder(ok({ id: "1" }));
    supabase.from.mockReturnValueOnce(builder);

    await createTransaction("expense", { amount_pln: 50, category: "  Materiały  " });

    expect(builder.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "expense",
        amount_pln: 50,
        category: "materiały",
        note: null,
        ts: expect.any(String),
      })
    );
    expect(builder.select).toHaveBeenCalled();
    expect(builder.single).toHaveBeenCalled();
  });

  it("passes through a provided note", async () => {
    const builder = makeQueryBuilder(ok({ id: "1" }));
    supabase.from.mockReturnValueOnce(builder);

    await createTransaction("income", { amount_pln: 20, category: "napiwek", note: "gotówka" });

    expect(builder.insert).toHaveBeenCalledWith(expect.objectContaining({ note: "gotówka" }));
  });
});

describe("deleteTransaction", () => {
  it("deletes by id", async () => {
    const builder = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(builder);

    await deleteTransaction("abc-123");

    expect(supabase.from).toHaveBeenCalledWith("business_transaction");
    expect(builder.delete).toHaveBeenCalled();
    expect(builder.eq).toHaveBeenCalledWith("id", "abc-123");
  });
});

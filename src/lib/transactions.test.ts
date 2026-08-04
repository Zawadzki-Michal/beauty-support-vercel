import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";
import { parseWarsawLocalIso } from "@/lib/warsawTime";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

import { createTransaction, deleteTransaction, listTransactions, updateTransaction } from "./transactions";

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

  it("uses a provided ts (date) instead of now", async () => {
    const builder = makeQueryBuilder(ok({ id: "1" }));
    supabase.from.mockReturnValueOnce(builder);

    await createTransaction("expense", { amount_pln: 20, category: "x", ts: "2026-01-15" });

    expect(builder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ ts: parseWarsawLocalIso("2026-01-15").toISOString() })
    );
  });
});

describe("updateTransaction", () => {
  it("only includes provided fields in the update", async () => {
    const builder = makeQueryBuilder(ok({ id: "1" }));
    supabase.from.mockReturnValueOnce(builder);

    await updateTransaction("1", { amount_pln: 75 });

    expect(builder.update).toHaveBeenCalledWith({ amount_pln: 75 });
    expect(builder.eq).toHaveBeenCalledWith("id", "1");
  });

  it("normalizes category and converts ts when provided", async () => {
    const builder = makeQueryBuilder(ok({ id: "1" }));
    supabase.from.mockReturnValueOnce(builder);

    await updateTransaction("1", { category: "  Materiały  ", note: "zaktualizowano", ts: "2026-02-01" });

    expect(builder.update).toHaveBeenCalledWith({
      category: "materiały",
      note: "zaktualizowano",
      ts: parseWarsawLocalIso("2026-02-01").toISOString(),
    });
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

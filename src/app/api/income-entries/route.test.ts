import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const listTransactions = vi.fn();
const createTransaction = vi.fn();
vi.mock("@/lib/transactions", () => ({
  listTransactions: (...args: unknown[]) => listTransactions(...args),
  createTransaction: (...args: unknown[]) => createTransaction(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/income-entries", () => {
  it("lists income transactions for the given period", async () => {
    listTransactions.mockResolvedValueOnce({ data: [{ id: 1, amount_pln: 20 }] });
    const res = await GET(new NextRequest("http://localhost/api/income-entries?period=today"));
    expect(listTransactions).toHaveBeenCalledWith("income", "today");
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([{ id: 1, amount_pln: 20 }]);
  });

  it("defaults to the month period", async () => {
    listTransactions.mockResolvedValueOnce({ data: [] });
    await GET(new NextRequest("http://localhost/api/income-entries"));
    expect(listTransactions).toHaveBeenCalledWith("income", "month");
  });

  it("returns 500 with the db error message on failure", async () => {
    listTransactions.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await GET(new NextRequest("http://localhost/api/income-entries"));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

describe("POST /api/income-entries", () => {
  it("creates an income entry and returns 201", async () => {
    createTransaction.mockResolvedValueOnce({ data: { id: 2, amount_pln: 50, category: "tip" }, error: null });
    const res = await POST(
      new NextRequest("http://localhost/api/income-entries", {
        method: "POST",
        body: JSON.stringify({ amount_pln: 50, category: "tip" }),
      })
    );
    expect(createTransaction).toHaveBeenCalledWith("income", { amount_pln: 50, category: "tip" });
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ id: 2, amount_pln: 50, category: "tip" });
  });

  it("returns 500 with the db error message when creation fails", async () => {
    createTransaction.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    const res = await POST(
      new NextRequest("http://localhost/api/income-entries", {
        method: "POST",
        body: JSON.stringify({ amount_pln: 50, category: "tip" }),
      })
    );
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });

  it("propagates the thrown validation error's status code", async () => {
    createTransaction.mockRejectedValueOnce(
      Object.assign(new Error("amount_pln and category are required"), { status: 400 })
    );
    const res = await POST(
      new NextRequest("http://localhost/api/income-entries", { method: "POST", body: JSON.stringify({}) })
    );
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "amount_pln and category are required" });
  });
});

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const listSalesForProduct = vi.fn();
vi.mock("@/lib/products", () => ({
  listSalesForProduct: (...args: unknown[]) => listSalesForProduct(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/products/[id]/sales", () => {
  it("returns the product's sales", async () => {
    listSalesForProduct.mockResolvedValueOnce({ data: [{ id: 1, quantity: 2 }] });
    const res = await GET(new NextRequest("http://localhost/api/products/1/sales"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(listSalesForProduct).toHaveBeenCalledWith(1);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([{ id: 1, quantity: 2 }]);
  });

  it("returns 500 with the db error message on failure", async () => {
    listSalesForProduct.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await GET(new NextRequest("http://localhost/api/products/1/sales"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

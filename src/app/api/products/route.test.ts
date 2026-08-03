import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const listProducts = vi.fn();
const createProduct = vi.fn();
vi.mock("@/lib/products", () => ({
  listProducts: (...args: unknown[]) => listProducts(...args),
  createProduct: (...args: unknown[]) => createProduct(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/products", () => {
  it("defaults to activeOnly=false", async () => {
    listProducts.mockResolvedValueOnce({ data: [] });
    const res = await GET(new NextRequest("http://localhost/api/products"));
    expect(listProducts).toHaveBeenCalledWith(false);
    expect(res.status).toBe(200);
  });

  it("passes activeOnly=true when ?active=true", async () => {
    listProducts.mockResolvedValueOnce({ data: [{ id: 1, name: "Szampon" }] });
    const res = await GET(new NextRequest("http://localhost/api/products?active=true"));
    expect(listProducts).toHaveBeenCalledWith(true);
    await expect(res.json()).resolves.toEqual([{ id: 1, name: "Szampon" }]);
  });

  it("returns 500 with the db error message on failure", async () => {
    listProducts.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await GET(new NextRequest("http://localhost/api/products"));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

describe("POST /api/products", () => {
  it("requires a name and non-negative cost/price", async () => {
    const res = await POST(
      new NextRequest("http://localhost/api/products", {
        method: "POST",
        body: JSON.stringify({ name: "", cost_pln: -1, price_pln: 40 }),
      })
    );
    expect(res.status).toBe(400);
    expect(createProduct).not.toHaveBeenCalled();
  });

  it("creates the product with defaults for quantity and low_stock_threshold", async () => {
    createProduct.mockResolvedValueOnce({ id: 1, name: "Szampon" });
    const res = await POST(
      new NextRequest("http://localhost/api/products", {
        method: "POST",
        body: JSON.stringify({ name: "Szampon", cost_pln: 20, price_pln: 40 }),
      })
    );
    expect(createProduct).toHaveBeenCalledWith("Szampon", 20, 40, 0, 2);
    expect(res.status).toBe(201);
  });

  it("propagates the thrown error's status code", async () => {
    createProduct.mockRejectedValueOnce(Object.assign(new Error("db down"), { status: 503 }));
    const res = await POST(
      new NextRequest("http://localhost/api/products", {
        method: "POST",
        body: JSON.stringify({ name: "Szampon", cost_pln: 20, price_pln: 40 }),
      })
    );
    expect(res.status).toBe(503);
  });
});

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH, DELETE } from "./route";

const updateProduct = vi.fn();
const deleteProduct = vi.fn();
vi.mock("@/lib/products", () => ({
  updateProduct: (...args: unknown[]) => updateProduct(...args),
  deleteProduct: (...args: unknown[]) => deleteProduct(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/products/[id]", () => {
  it("passes through only the fields present in the body", async () => {
    updateProduct.mockResolvedValueOnce({ id: 1, price_pln: 45 });
    const res = await PATCH(
      new NextRequest("http://localhost/api/products/1", { method: "PATCH", body: JSON.stringify({ price_pln: 45 }) }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(updateProduct).toHaveBeenCalledWith(1, { price_pln: 45 });
    expect(res.status).toBe(200);
  });

  it("passes restock_quantity through", async () => {
    updateProduct.mockResolvedValueOnce({ id: 1, quantity: 15 });
    await PATCH(
      new NextRequest("http://localhost/api/products/1", {
        method: "PATCH",
        body: JSON.stringify({ restock_quantity: 10 }),
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(updateProduct).toHaveBeenCalledWith(1, { restock_quantity: 10 });
  });

  it("propagates the thrown error's status code", async () => {
    updateProduct.mockRejectedValueOnce(Object.assign(new Error("Nie znaleziono produktu."), { status: 404 }));
    const res = await PATCH(
      new NextRequest("http://localhost/api/products/1", { method: "PATCH", body: JSON.stringify({ price_pln: 45 }) }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/products/[id]", () => {
  it("returns the delete/deactivate result", async () => {
    deleteProduct.mockResolvedValueOnce({ data: { ok: true, deactivated: true } });
    const res = await DELETE(new NextRequest("http://localhost/api/products/1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(deleteProduct).toHaveBeenCalledWith(1);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, deactivated: true });
  });

  it("returns 500 with the db error message on failure", async () => {
    deleteProduct.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await DELETE(new NextRequest("http://localhost/api/products/1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

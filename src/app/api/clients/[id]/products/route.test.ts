import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const listSalesForClient = vi.fn();
vi.mock("@/lib/products", () => ({
  listSalesForClient: (...args: unknown[]) => listSalesForClient(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/clients/[id]/products", () => {
  it("returns the client's purchased products", async () => {
    listSalesForClient.mockResolvedValueOnce({ data: [{ id: 1, product_name: "Szampon" }] });
    const res = await GET(new NextRequest("http://localhost/api/clients/1/products"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(listSalesForClient).toHaveBeenCalledWith(1);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([{ id: 1, product_name: "Szampon" }]);
  });

  it("returns 500 with the db error message on failure", async () => {
    listSalesForClient.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await GET(new NextRequest("http://localhost/api/clients/1/products"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

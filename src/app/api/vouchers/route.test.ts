import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const listAllVouchers = vi.fn();
vi.mock("@/lib/vouchers", () => ({
  listAllVouchers: (...args: unknown[]) => listAllVouchers(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/vouchers", () => {
  it("defaults to activeOnly=false", async () => {
    listAllVouchers.mockResolvedValueOnce({ data: [] });
    const res = await GET(new NextRequest("http://localhost/api/vouchers"));
    expect(listAllVouchers).toHaveBeenCalledWith(false);
    expect(res.status).toBe(200);
  });

  it("passes activeOnly=true when ?active=true", async () => {
    listAllVouchers.mockResolvedValueOnce({ data: [{ id: 1, client_name: "Anna" }] });
    const res = await GET(new NextRequest("http://localhost/api/vouchers?active=true"));
    expect(listAllVouchers).toHaveBeenCalledWith(true);
    await expect(res.json()).resolves.toEqual([{ id: 1, client_name: "Anna" }]);
  });

  it("returns 500 with the db error message on failure", async () => {
    listAllVouchers.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await GET(new NextRequest("http://localhost/api/vouchers"));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const listClientVouchers = vi.fn();
const createVoucher = vi.fn();
vi.mock("@/lib/vouchers", () => ({
  listClientVouchers: (...args: unknown[]) => listClientVouchers(...args),
  createVoucher: (...args: unknown[]) => createVoucher(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/clients/[id]/vouchers", () => {
  it("returns the client's vouchers", async () => {
    listClientVouchers.mockResolvedValueOnce({ data: [{ id: 1, description: "V" }] });
    const res = await GET(new NextRequest("http://localhost/api/clients/1/vouchers"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(listClientVouchers).toHaveBeenCalledWith(1);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([{ id: 1, description: "V" }]);
  });

  it("returns 500 with the db error message on failure", async () => {
    listClientVouchers.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await GET(new NextRequest("http://localhost/api/clients/1/vouchers"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

describe("POST /api/clients/[id]/vouchers", () => {
  it("requires a description and a positive amount", async () => {
    const res = await POST(
      new NextRequest("http://localhost/api/clients/1/vouchers", {
        method: "POST",
        body: JSON.stringify({ description: "", amount_total_pln: 0 }),
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "description i amount_total_pln (> 0) są wymagane" });
    expect(createVoucher).not.toHaveBeenCalled();
  });

  it("creates the voucher and returns 201", async () => {
    createVoucher.mockResolvedValueOnce({ id: 5, description: "Pakiet", amount_total_pln: 500, amount_remaining_pln: 500 });
    const res = await POST(
      new NextRequest("http://localhost/api/clients/1/vouchers", {
        method: "POST",
        body: JSON.stringify({ description: "Pakiet", amount_total_pln: 500 }),
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(createVoucher).toHaveBeenCalledWith(1, "Pakiet", 500);
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ id: 5, description: "Pakiet", amount_total_pln: 500, amount_remaining_pln: 500 });
  });

  it("propagates the thrown error's status code", async () => {
    createVoucher.mockRejectedValueOnce(Object.assign(new Error("db down"), { status: 503 }));
    const res = await POST(
      new NextRequest("http://localhost/api/clients/1/vouchers", {
        method: "POST",
        body: JSON.stringify({ description: "Pakiet", amount_total_pln: 500 }),
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toEqual({ error: "db down" });
  });
});

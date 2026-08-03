import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE } from "./route";

const deleteVoucher = vi.fn();
vi.mock("@/lib/vouchers", () => ({
  deleteVoucher: (...args: unknown[]) => deleteVoucher(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("DELETE /api/clients/[id]/vouchers/[voucherId]", () => {
  it("deletes the voucher", async () => {
    deleteVoucher.mockResolvedValueOnce({ error: null });
    const res = await DELETE(new NextRequest("http://localhost/api/clients/1/vouchers/2", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1", voucherId: "2" }),
    });
    expect(deleteVoucher).toHaveBeenCalledWith(1, 2);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
  });

  it("returns 500 with the db error message on failure", async () => {
    deleteVoucher.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await DELETE(new NextRequest("http://localhost/api/clients/1/vouchers/2", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1", voucherId: "2" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

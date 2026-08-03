import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const listVoucherRedemptions = vi.fn();
vi.mock("@/lib/vouchers", () => ({
  listVoucherRedemptions: (...args: unknown[]) => listVoucherRedemptions(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/vouchers/[voucherId]/redemptions", () => {
  it("returns the voucher's redemptions", async () => {
    listVoucherRedemptions.mockResolvedValueOnce({ data: [{ id: 1, amount_pln: 40 }] });
    const res = await GET(new NextRequest("http://localhost/api/vouchers/5/redemptions"), {
      params: Promise.resolve({ voucherId: "5" }),
    });
    expect(listVoucherRedemptions).toHaveBeenCalledWith(5);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([{ id: 1, amount_pln: 40 }]);
  });

  it("returns 500 with the db error message on failure", async () => {
    listVoucherRedemptions.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await GET(new NextRequest("http://localhost/api/vouchers/5/redemptions"), {
      params: Promise.resolve({ voucherId: "5" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

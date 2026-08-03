import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const redeemVoucher = vi.fn();
vi.mock("@/lib/vouchers", () => ({
  redeemVoucher: (...args: unknown[]) => redeemVoucher(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

function post(body: unknown) {
  return POST(new NextRequest("http://localhost/api/clients/1/vouchers/2/redeem", { method: "POST", body: JSON.stringify(body) }), {
    params: Promise.resolve({ id: "1", voucherId: "2" }),
  });
}

describe("POST /api/clients/[id]/vouchers/[voucherId]/redeem", () => {
  it("requires a positive amount", async () => {
    const res = await post({ amount_pln: 0 });
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "amount_pln (> 0) jest wymagane" });
    expect(redeemVoucher).not.toHaveBeenCalled();
  });

  it("redeems the voucher with note and appointment_id defaulted to null", async () => {
    redeemVoucher.mockResolvedValueOnce({ id: 2, amount_remaining_pln: 60 });
    const res = await post({ amount_pln: 40 });
    expect(redeemVoucher).toHaveBeenCalledWith(2, 40, null, null);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ id: 2, amount_remaining_pln: 60 });
  });

  it("passes through note and appointment_id when given", async () => {
    redeemVoucher.mockResolvedValueOnce({ id: 2, amount_remaining_pln: 60 });
    await post({ amount_pln: 40, note: "wizyta", appointment_id: 9 });
    expect(redeemVoucher).toHaveBeenCalledWith(2, 40, "wizyta", 9);
  });

  it("propagates the thrown error's status code", async () => {
    redeemVoucher.mockRejectedValueOnce(Object.assign(new Error("Kwota przekracza pozostałe środki na voucherze."), { status: 400 }));
    const res = await post({ amount_pln: 999 });
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "Kwota przekracza pozostałe środki na voucherze." });
  });
});

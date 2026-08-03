import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const recordSale = vi.fn();
vi.mock("@/lib/products", () => ({
  recordSale: (...args: unknown[]) => recordSale(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

function post(body: unknown) {
  return POST(new NextRequest("http://localhost/api/products/1/sell", { method: "POST", body: JSON.stringify(body) }), {
    params: Promise.resolve({ id: "1" }),
  });
}

describe("POST /api/products/[id]/sell", () => {
  it("requires a positive quantity and non-negative price", async () => {
    const res = await post({ quantity: 0, price_charged_pln: 40 });
    expect(res.status).toBe(400);
    expect(recordSale).not.toHaveBeenCalled();
  });

  it("defaults client_id and note to null", async () => {
    recordSale.mockResolvedValueOnce({ id: 1 });
    await post({ quantity: 2, price_charged_pln: 40 });
    expect(recordSale).toHaveBeenCalledWith(1, null, 2, 40, null);
  });

  it("passes client_id and note through when given", async () => {
    recordSale.mockResolvedValueOnce({ id: 1 });
    const res = await post({ quantity: 2, price_charged_pln: 40, client_id: 5, note: "prezent" });
    expect(recordSale).toHaveBeenCalledWith(1, 5, 2, 40, "prezent");
    expect(res.status).toBe(201);
  });

  it("propagates the thrown error's status code", async () => {
    recordSale.mockRejectedValueOnce(Object.assign(new Error("Ilość przekracza dostępny stan magazynowy."), { status: 400 }));
    const res = await post({ quantity: 99, price_charged_pln: 40 });
    expect(res.status).toBe(400);
  });
});

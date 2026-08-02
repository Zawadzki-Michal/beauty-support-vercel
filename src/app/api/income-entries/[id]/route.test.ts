import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE } from "./route";

const deleteTransaction = vi.fn();
vi.mock("@/lib/transactions", () => ({
  deleteTransaction: (...args: unknown[]) => deleteTransaction(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("DELETE /api/income-entries/[id]", () => {
  it("deletes the income entry", async () => {
    deleteTransaction.mockResolvedValueOnce({ error: null });
    const res = await DELETE(new NextRequest("http://localhost/api/income-entries/1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(deleteTransaction).toHaveBeenCalledWith("1");
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
  });

  it("returns 500 with the db error message on failure", async () => {
    deleteTransaction.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await DELETE(new NextRequest("http://localhost/api/income-entries/1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const getProductReport = vi.fn();
vi.mock("@/lib/products", () => ({
  getProductReport: (...args: unknown[]) => getProductReport(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/products/report", () => {
  it("returns the report for the requested period", async () => {
    getProductReport.mockResolvedValueOnce({ data: { revenue_pln: 100, cost_pln: 50, profit_pln: 50, units_sold: 3 } });
    const res = await GET(new NextRequest("http://localhost/api/products/report?period=today"));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ revenue_pln: 100, cost_pln: 50, profit_pln: 50, units_sold: 3 });
  });

  it("returns 500 with the db error message on failure", async () => {
    getProductReport.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await GET(new NextRequest("http://localhost/api/products/report"));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

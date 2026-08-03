import { afterEach, describe, expect, it, vi } from "vitest";
import { financeApi } from "./financeApi";

function mockFetch(body: unknown, status = 200) {
  const fn = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("financeApi.getReport", () => {
  it("calls GET /api/business/report with the period and resolves with the parsed report", async () => {
    const report = {
      period: "week",
      label: "This week",
      income_pln: 100,
      visit_count: 2,
      expenses_pln: 10,
      net_pln: 90,
      upcoming_appointments: 3,
    };
    const fetchMock = mockFetch(report);
    const result = await financeApi.getReport("week");
    expect(fetchMock).toHaveBeenCalledWith("/api/business/report?period=week");
    expect(result).toEqual(report);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(financeApi.getReport("today")).rejects.toThrow("boom");
  });

  it("throws a default message when the server gives no error field", async () => {
    mockFetch({}, 500);
    await expect(financeApi.getReport("today")).rejects.toThrow("Request failed (500)");
  });
});

describe("financeApi.getIncomeEntries", () => {
  it("calls GET /api/business/income with the period and resolves with the parsed list", async () => {
    const fetchMock = mockFetch([{ id: "1", source: "manual", label: "Tip", sublabel: null, date: "2026-01-01", amount_pln: 50 }]);
    const result = await financeApi.getIncomeEntries("month");
    expect(fetchMock).toHaveBeenCalledWith("/api/business/income?period=month");
    expect(result).toEqual([{ id: "1", source: "manual", label: "Tip", sublabel: null, date: "2026-01-01", amount_pln: 50 }]);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(financeApi.getIncomeEntries("month")).rejects.toThrow("boom");
  });
});

describe("financeApi.listExpenses", () => {
  it("calls GET /api/expenses with the period and resolves with the parsed list", async () => {
    const fetchMock = mockFetch([{ id: 1, amount_pln: 20, category: "supplies", note: null, ts: "2026-01-01" }]);
    const result = await financeApi.listExpenses("today");
    expect(fetchMock).toHaveBeenCalledWith("/api/expenses?period=today");
    expect(result).toEqual([{ id: 1, amount_pln: 20, category: "supplies", note: null, ts: "2026-01-01" }]);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(financeApi.listExpenses("today")).rejects.toThrow("boom");
  });
});

describe("financeApi.createExpense", () => {
  it("POSTs the input as JSON and resolves with the created transaction", async () => {
    const input = { amount_pln: 20, category: "supplies", note: "gloves" };
    const fetchMock = mockFetch({ id: 2, amount_pln: 20, category: "supplies", note: "gloves", ts: "2026-01-02" }, 201);
    const result = await financeApi.createExpense(input);
    expect(fetchMock).toHaveBeenCalledWith("/api/expenses", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    expect(result).toEqual({ id: 2, amount_pln: 20, category: "supplies", note: "gloves", ts: "2026-01-02" });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "invalid amount" }, 400);
    await expect(financeApi.createExpense({ amount_pln: -1, category: "x" })).rejects.toThrow("invalid amount");
  });
});

describe("financeApi.updateExpense", () => {
  it("PATCHes the input as JSON and resolves with the updated transaction", async () => {
    const input = { amount_pln: 25, ts: "2026-01-02" };
    const fetchMock = mockFetch({ id: 2, amount_pln: 25, category: "supplies", note: "gloves", ts: "2026-01-02T10:00:00Z" });
    const result = await financeApi.updateExpense(2, input);
    expect(fetchMock).toHaveBeenCalledWith("/api/expenses/2", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    expect(result.amount_pln).toBe(25);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "not found" }, 404);
    await expect(financeApi.updateExpense(2, { amount_pln: 1 })).rejects.toThrow("not found");
  });
});

describe("financeApi.deleteExpense", () => {
  it("calls DELETE /api/expenses/:id and resolves with ok", async () => {
    const fetchMock = mockFetch({ ok: true });
    const result = await financeApi.deleteExpense(5);
    expect(fetchMock).toHaveBeenCalledWith("/api/expenses/5", { method: "DELETE" });
    expect(result).toEqual({ ok: true });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "not found" }, 404);
    await expect(financeApi.deleteExpense(5)).rejects.toThrow("not found");
  });
});

describe("financeApi.createIncomeEntry", () => {
  it("POSTs the input as JSON to /api/income-entries and resolves with the created transaction", async () => {
    const input = { amount_pln: 30, category: "tip" };
    const fetchMock = mockFetch({ id: 3, amount_pln: 30, category: "tip", note: null, ts: "2026-01-03" }, 201);
    const result = await financeApi.createIncomeEntry(input);
    expect(fetchMock).toHaveBeenCalledWith("/api/income-entries", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    expect(result).toEqual({ id: 3, amount_pln: 30, category: "tip", note: null, ts: "2026-01-03" });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "invalid amount" }, 400);
    await expect(financeApi.createIncomeEntry({ amount_pln: -1, category: "x" })).rejects.toThrow("invalid amount");
  });
});

describe("financeApi.updateIncomeEntry", () => {
  it("PATCHes the input as JSON to /api/income-entries/:id and resolves with the updated transaction", async () => {
    const input = { amount_pln: 35, ts: "2026-01-03" };
    const fetchMock = mockFetch({ id: 3, amount_pln: 35, category: "tip", note: null, ts: "2026-01-03T10:00:00Z" });
    const result = await financeApi.updateIncomeEntry(3, input);
    expect(fetchMock).toHaveBeenCalledWith("/api/income-entries/3", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    expect(result.amount_pln).toBe(35);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "not found" }, 404);
    await expect(financeApi.updateIncomeEntry(3, { amount_pln: 1 })).rejects.toThrow("not found");
  });
});

describe("financeApi.deleteIncomeEntry", () => {
  it("calls DELETE /api/income-entries/:id and resolves with ok", async () => {
    const fetchMock = mockFetch({ ok: true });
    const result = await financeApi.deleteIncomeEntry(6);
    expect(fetchMock).toHaveBeenCalledWith("/api/income-entries/6", { method: "DELETE" });
    expect(result).toEqual({ ok: true });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "not found" }, 404);
    await expect(financeApi.deleteIncomeEntry(6)).rejects.toThrow("not found");
  });
});

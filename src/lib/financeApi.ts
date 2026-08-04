export type Period = "today" | "week" | "month";

export type BusinessReport = {
  period: Period;
  label: string;
  income_pln: number;
  visit_count: number;
  expenses_pln: number;
  net_pln: number;
  upcoming_appointments: number;
};

export type IncomeEntry = {
  id: string;
  source: "appointment" | "manual" | "voucher";
  label: string;
  sublabel: string | null;
  date: string;
  amount_pln: number;
};

export type Transaction = {
  id: number;
  amount_pln: number;
  category: string;
  note: string | null;
  ts: string;
};

export type TransactionInput = { amount_pln: number; category: string; note?: string | null; ts?: string };

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return body as T;
}

export const financeApi = {
  getReport(period: Period) {
    return fetch(`/api/business/report?period=${period}`).then((r) => json<BusinessReport>(r));
  },
  getIncomeEntries(period: Period) {
    return fetch(`/api/business/income?period=${period}`).then((r) => json<IncomeEntry[]>(r));
  },
  listExpenses(period: Period) {
    return fetch(`/api/expenses?period=${period}`).then((r) => json<Transaction[]>(r));
  },
  createExpense(input: TransactionInput) {
    return fetch("/api/expenses", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }).then((r) => json<Transaction>(r));
  },
  updateExpense(id: number, input: Partial<TransactionInput>) {
    return fetch(`/api/expenses/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }).then((r) => json<Transaction>(r));
  },
  deleteExpense(id: number) {
    return fetch(`/api/expenses/${id}`, { method: "DELETE" }).then((r) => json<{ ok: boolean }>(r));
  },
  createIncomeEntry(input: TransactionInput) {
    return fetch("/api/income-entries", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }).then((r) => json<Transaction>(r));
  },
  updateIncomeEntry(id: number, input: Partial<TransactionInput>) {
    return fetch(`/api/income-entries/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }).then((r) => json<Transaction>(r));
  },
  deleteIncomeEntry(id: number) {
    return fetch(`/api/income-entries/${id}`, { method: "DELETE" }).then((r) => json<{ ok: boolean }>(r));
  },
};

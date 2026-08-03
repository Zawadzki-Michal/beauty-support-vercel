import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import FinanceView from "./FinanceView";
import { financeApi, type BusinessReport, type IncomeEntry, type Transaction } from "@/lib/financeApi";
import { vouchersApi, type VoucherWithClient } from "@/lib/vouchersApi";

vi.mock("@/lib/financeApi", () => ({
  financeApi: {
    getReport: vi.fn(),
    getIncomeEntries: vi.fn(),
    listExpenses: vi.fn(),
    createExpense: vi.fn(),
    deleteExpense: vi.fn(),
    createIncomeEntry: vi.fn(),
    deleteIncomeEntry: vi.fn(),
  },
}));

vi.mock("@/lib/vouchersApi", () => ({
  vouchersApi: {
    listAll: vi.fn(),
    listRedemptions: vi.fn(),
    redeem: vi.fn(),
  },
}));

const report: BusinessReport = {
  period: "month",
  label: "Miesiąc",
  income_pln: 100,
  visit_count: 2,
  expenses_pln: 40,
  net_pln: 60,
  upcoming_appointments: 3,
};

const incomeEntries: IncomeEntry[] = [
  { id: "manual-1", source: "manual", label: "Sprzedaż kremu", sublabel: null, date: "2026-08-01", amount_pln: 30 },
];

const expenses: Transaction[] = [
  { id: 1, amount_pln: 40, category: "materiały", note: "zapas", ts: "2026-08-01T10:00:00Z" },
];

function setupHappyPath() {
  vi.mocked(financeApi.getReport).mockResolvedValue(report);
  vi.mocked(financeApi.getIncomeEntries).mockResolvedValue(incomeEntries);
  vi.mocked(financeApi.listExpenses).mockResolvedValue(expenses);
  vi.mocked(vouchersApi.listAll).mockResolvedValue([]);
}

describe("FinanceView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads and renders the report, income and expenses for the default (month) period", async () => {
    setupHappyPath();
    render(<FinanceView />);

    expect(financeApi.getReport).toHaveBeenCalledWith("month");

    expect(await screen.findByText("100.00 zł")).toBeInTheDocument();
    expect(screen.getByText("60.00 zł")).toBeInTheDocument();
    expect(screen.getByText("Sprzedaż kremu")).toBeInTheDocument();
    expect(screen.getByText("materiały")).toBeInTheDocument();
  });

  it("shows a voucher-purchase income entry without a delete button", async () => {
    vi.mocked(financeApi.getReport).mockResolvedValue(report);
    vi.mocked(financeApi.getIncomeEntries).mockResolvedValue([
      { id: "voucher-9", source: "voucher", label: "Anna Nowak", sublabel: "Pakiet 5 zabiegów", date: "2026-08-01", amount_pln: 500 },
    ]);
    vi.mocked(financeApi.listExpenses).mockResolvedValue([]);
    vi.mocked(vouchersApi.listAll).mockResolvedValue([]);

    render(<FinanceView />);

    expect(await screen.findByText("Anna Nowak")).toBeInTheDocument();
    expect(screen.getByText("Pakiet 5 zabiegów")).toBeInTheDocument();
    expect(screen.getByText("+500.00 zł")).toBeInTheDocument();
    expect(screen.queryByLabelText("Usuń wpis")).not.toBeInTheDocument();
  });

  it("shows an error banner when a request fails", async () => {
    vi.mocked(financeApi.getReport).mockRejectedValue(new Error("Nie udało się wczytać raportu"));
    vi.mocked(financeApi.getIncomeEntries).mockResolvedValue([]);
    vi.mocked(financeApi.listExpenses).mockResolvedValue([]);
    vi.mocked(vouchersApi.listAll).mockResolvedValue([]);

    render(<FinanceView />);

    expect(await screen.findByText("Nie udało się wczytać raportu")).toBeInTheDocument();
  });

  it("refetches the report for the newly selected period", async () => {
    setupHappyPath();
    const user = userEvent.setup();
    render(<FinanceView />);
    await screen.findByText("100.00 zł");

    await user.click(screen.getByRole("button", { name: "Dziś" }));

    await waitFor(() => expect(financeApi.getReport).toHaveBeenCalledWith("today"));
  });

  it("adds a new income entry through the modal", async () => {
    setupHappyPath();
    vi.mocked(financeApi.createIncomeEntry).mockResolvedValue({
      id: 2,
      amount_pln: 50,
      category: "sprzedaż produktu",
      note: null,
      ts: "2026-08-02T10:00:00Z",
    });
    const user = userEvent.setup();
    render(<FinanceView />);
    await screen.findByText("100.00 zł");

    await user.click(screen.getByRole("button", { name: "+ Dodaj dochód" }));
    expect(screen.getByText("+ Nowy dochód")).toBeInTheDocument();

    await user.type(screen.getByRole("spinbutton"), "50");
    await user.type(screen.getByPlaceholderText("np. sprzedaż produktu"), "sprzedaż produktu");
    await user.click(screen.getByRole("button", { name: "Zapisz dochód" }));

    await waitFor(() =>
      expect(financeApi.createIncomeEntry).toHaveBeenCalledWith({
        amount_pln: 50,
        category: "sprzedaż produktu",
        note: null,
      })
    );
  });

  it("shows active vouchers by default and toggles to all vouchers", async () => {
    setupHappyPath();
    const activeVoucher: VoucherWithClient = {
      id: 1,
      client_id: 1,
      client_name: "Anna Nowak",
      description: "Pakiet 5 zabiegów",
      amount_total_pln: 500,
      amount_remaining_pln: 300,
      purchased_at: "2026-01-01T00:00:00Z",
    };
    vi.mocked(vouchersApi.listAll).mockResolvedValue([activeVoucher]);
    const user = userEvent.setup();
    render(<FinanceView />);
    await screen.findByText("100.00 zł");

    expect(await screen.findByText("Anna Nowak")).toBeInTheDocument();
    expect(screen.getByText("Pakiet 5 zabiegów")).toBeInTheDocument();
    expect(vouchersApi.listAll).toHaveBeenCalledWith(true);

    await user.click(screen.getByRole("button", { name: "Pokaż wszystkie" }));
    await waitFor(() => expect(vouchersApi.listAll).toHaveBeenCalledWith(false));
  });

  it("opens the voucher detail modal when a voucher row is clicked", async () => {
    setupHappyPath();
    const activeVoucher: VoucherWithClient = {
      id: 1,
      client_id: 1,
      client_name: "Anna Nowak",
      description: "Pakiet 5 zabiegów",
      amount_total_pln: 500,
      amount_remaining_pln: 300,
      purchased_at: "2026-01-01T00:00:00Z",
    };
    vi.mocked(vouchersApi.listAll).mockResolvedValue([activeVoucher]);
    vi.mocked(vouchersApi.listRedemptions).mockResolvedValue([]);
    const user = userEvent.setup();
    render(<FinanceView />);
    await screen.findByText("100.00 zł");
    await screen.findByText("Anna Nowak");

    await user.click(screen.getByText("Anna Nowak"));

    expect(await screen.findByText("Historia wykorzystania")).toBeInTheDocument();
  });

  it("deletes an expense after confirming", async () => {
    setupHappyPath();
    vi.mocked(financeApi.deleteExpense).mockResolvedValue({ ok: true });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    render(<FinanceView />);
    await screen.findByText("materiały");

    await user.click(screen.getByRole("button", { name: "Usuń koszt" }));

    expect(window.confirm).toHaveBeenCalledWith("Usunąć ten koszt?");
    await waitFor(() => expect(financeApi.deleteExpense).toHaveBeenCalledWith(1));
  });
});

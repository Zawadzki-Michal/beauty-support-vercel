import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import FinanceView from "./FinanceView";
import { financeApi, type BusinessReport, type IncomeEntry, type Transaction } from "@/lib/financeApi";
import { vouchersApi, type VoucherWithClient } from "@/lib/vouchersApi";
import { productsApi, type Product } from "@/lib/productsApi";
import { clientsApi } from "@/lib/clientsApi";

vi.mock("@/lib/financeApi", () => ({
  financeApi: {
    getReport: vi.fn(),
    getIncomeEntries: vi.fn(),
    listExpenses: vi.fn(),
    createExpense: vi.fn(),
    updateExpense: vi.fn(),
    deleteExpense: vi.fn(),
    createIncomeEntry: vi.fn(),
    updateIncomeEntry: vi.fn(),
    deleteIncomeEntry: vi.fn(),
  },
}));

vi.mock("@/lib/vouchersApi", () => ({
  vouchersApi: {
    listAll: vi.fn(),
    listRedemptions: vi.fn(),
    redeem: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock("@/lib/productsApi", () => ({
  productsApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    sell: vi.fn(),
    salesForProduct: vi.fn(),
    report: vi.fn(),
  },
}));

vi.mock("@/lib/clientsApi", () => ({
  clientsApi: {
    list: vi.fn(),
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
  vi.mocked(productsApi.list).mockResolvedValue([]);
  vi.mocked(productsApi.report).mockResolvedValue({ revenue_pln: 0, cost_pln: 0, profit_pln: 0, units_sold: 0 });
  vi.mocked(clientsApi.list).mockResolvedValue([]);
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
    vi.mocked(productsApi.list).mockResolvedValue([]);
    vi.mocked(productsApi.report).mockResolvedValue({ revenue_pln: 0, cost_pln: 0, profit_pln: 0, units_sold: 0 });
    vi.mocked(clientsApi.list).mockResolvedValue([]);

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
    vi.mocked(productsApi.list).mockResolvedValue([]);
    vi.mocked(productsApi.report).mockResolvedValue({ revenue_pln: 0, cost_pln: 0, profit_pln: 0, units_sold: 0 });
    vi.mocked(clientsApi.list).mockResolvedValue([]);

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
        ts: expect.any(String),
      })
    );
  });

  it("edits a manual income entry through the modal", async () => {
    setupHappyPath();
    vi.mocked(financeApi.updateIncomeEntry).mockResolvedValue({
      id: 1,
      amount_pln: 45,
      category: "sprzedaż kremu",
      note: null,
      ts: "2026-08-01T10:00:00Z",
    });
    const user = userEvent.setup();
    render(<FinanceView />);
    await screen.findByText("Sprzedaż kremu");

    await user.click(screen.getByLabelText("Edytuj wpis"));
    expect(screen.getByText("Edytuj dochód")).toBeInTheDocument();

    const amountInput = screen.getByRole("spinbutton");
    await user.clear(amountInput);
    await user.type(amountInput, "45");
    await user.click(screen.getByRole("button", { name: "Zapisz zmiany" }));

    await waitFor(() =>
      expect(financeApi.updateIncomeEntry).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ amount_pln: 45, category: "Sprzedaż kremu" })
      )
    );
  });

  it("edits an expense through the modal", async () => {
    setupHappyPath();
    vi.mocked(financeApi.updateExpense).mockResolvedValue({
      id: 1,
      amount_pln: 55,
      category: "materiały",
      note: "zapas",
      ts: "2026-08-01T10:00:00Z",
    });
    const user = userEvent.setup();
    render(<FinanceView />);
    await screen.findByText("materiały");

    await user.click(screen.getByLabelText("Edytuj koszt"));
    expect(screen.getByText("Edytuj koszt")).toBeInTheDocument();

    const amountInput = screen.getByRole("spinbutton");
    await user.clear(amountInput);
    await user.type(amountInput, "55");
    await user.click(screen.getByRole("button", { name: "Zapisz zmiany" }));

    await waitFor(() =>
      expect(financeApi.updateExpense).toHaveBeenCalledWith(1, expect.objectContaining({ amount_pln: 55 }))
    );
  });

  it("adds a new voucher for a client through the modal", async () => {
    setupHappyPath();
    vi.mocked(clientsApi.list).mockResolvedValue([
      {
        id: 1,
        name: "Anna Nowak",
        phone: "500 000 000",
        has_whatsapp: true,
        facebook_handle: null,
        preferred_channel: "sms",
        notes: null,
        created_at: "2026-01-01T00:00:00Z",
      },
    ]);
    vi.mocked(vouchersApi.create).mockResolvedValue({
      id: 9,
      client_id: 1,
      description: "Pakiet 3 zabiegów",
      amount_total_pln: 300,
      amount_remaining_pln: 300,
      purchased_at: "2026-08-01T00:00:00Z",
    });
    const user = userEvent.setup();
    render(<FinanceView />);
    await screen.findByText("100.00 zł");

    await user.click(screen.getByRole("button", { name: "+ Nowy voucher" }));
    await user.type(screen.getByPlaceholderText("np. Pakiet 5 zabiegów NANOFRAX"), "Pakiet 3 zabiegów");
    await user.type(screen.getByRole("spinbutton"), "300");
    await user.click(screen.getByRole("button", { name: "Zapisz voucher" }));

    await waitFor(() => expect(vouchersApi.create).toHaveBeenCalledWith(1, "Pakiet 3 zabiegów", 300));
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

  describe("products", () => {
    const product: Product = {
      id: 1,
      name: "Szampon",
      cost_pln: 20,
      price_pln: 40,
      quantity: 1,
      low_stock_threshold: 2,
      active: true,
      created_at: "2026-01-01T00:00:00Z",
    };

    it("shows a low-stock warning banner", async () => {
      setupHappyPath();
      vi.mocked(productsApi.list).mockResolvedValue([product]);
      render(<FinanceView />);
      await screen.findByText("100.00 zł");

      expect(await screen.findByText(/Niski stan: Szampon \(1 szt\.\)/)).toBeInTheDocument();
    });

    it("shows the period-scoped revenue/profit/units summary", async () => {
      setupHappyPath();
      vi.mocked(productsApi.report).mockResolvedValue({ revenue_pln: 120, cost_pln: 65, profit_pln: 55, units_sold: 7 });
      render(<FinanceView />);
      await screen.findByText("100.00 zł");

      expect(await screen.findByText("120.00 zł")).toBeInTheDocument();
      expect(screen.getByText("55.00 zł")).toBeInTheDocument();
      expect(screen.getByText("7")).toBeInTheDocument();
    });

    it("adds a new product through the modal", async () => {
      setupHappyPath();
      vi.mocked(productsApi.create).mockResolvedValue(product);
      const user = userEvent.setup();
      render(<FinanceView />);
      await screen.findByText("100.00 zł");

      await user.click(screen.getByRole("button", { name: "+ Nowy produkt" }));
      await user.type(screen.getByPlaceholderText("np. Szampon"), "Szampon");
      await user.type(screen.getByPlaceholderText("Koszt (zł/szt.)"), "20");
      await user.type(screen.getByPlaceholderText("Cena (zł/szt.)"), "40");
      await user.click(screen.getByRole("button", { name: "Zapisz produkt" }));

      await waitFor(() =>
        expect(productsApi.create).toHaveBeenCalledWith({
          name: "Szampon",
          cost_pln: 20,
          price_pln: 40,
          quantity: 0,
          low_stock_threshold: 2,
        })
      );
    });

    it("records a sale from the product detail modal", async () => {
      setupHappyPath();
      vi.mocked(productsApi.list).mockResolvedValue([{ ...product, quantity: 5 }]);
      vi.mocked(productsApi.salesForProduct).mockResolvedValue([]);
      vi.mocked(productsApi.sell).mockResolvedValue({
        id: 1,
        product_id: 1,
        client_id: null,
        quantity: 2,
        price_charged_pln: 40,
        cost_pln_at_sale: 20,
        sold_at: "2026-01-02T00:00:00Z",
        note: null,
      });
      const user = userEvent.setup();
      render(<FinanceView />);
      await screen.findByText("100.00 zł");
      await user.click(screen.getByText("Szampon"));
      await screen.findByText("Historia sprzedaży");

      const quantityInput = screen.getByPlaceholderText("Ilość");
      await user.clear(quantityInput);
      await user.type(quantityInput, "2");
      await user.click(screen.getByRole("button", { name: "Sprzedaj" }));

      await waitFor(() =>
        expect(productsApi.sell).toHaveBeenCalledWith(1, { client_id: undefined, quantity: 2, price_charged_pln: 40 })
      );
    });

    it("restocks a product from the detail modal", async () => {
      setupHappyPath();
      vi.mocked(productsApi.list).mockResolvedValue([product]);
      vi.mocked(productsApi.salesForProduct).mockResolvedValue([]);
      vi.mocked(productsApi.update).mockResolvedValue({ ...product, quantity: 11 });
      const user = userEvent.setup();
      render(<FinanceView />);
      await screen.findByText("100.00 zł");
      await user.click(screen.getByText("Szampon"));
      await screen.findByText("Historia sprzedaży");

      await user.type(screen.getByPlaceholderText("Ilość dostawy"), "10");
      await user.click(screen.getByRole("button", { name: "Dodaj" }));

      await waitFor(() => expect(productsApi.update).toHaveBeenCalledWith(1, { restock_quantity: 10 }));
    });

    it("deletes a product after confirming", async () => {
      setupHappyPath();
      vi.mocked(productsApi.list).mockResolvedValue([product]);
      vi.mocked(productsApi.salesForProduct).mockResolvedValue([]);
      vi.mocked(productsApi.remove).mockResolvedValue({ ok: true });
      vi.spyOn(window, "confirm").mockReturnValue(true);
      const user = userEvent.setup();
      render(<FinanceView />);
      await screen.findByText("100.00 zł");
      await user.click(screen.getByText("Szampon"));
      await screen.findByText("Historia sprzedaży");

      await user.click(screen.getByRole("button", { name: "Usuń produkt" }));

      expect(window.confirm).toHaveBeenCalledWith('Usunąć produkt "Szampon"?');
      await waitFor(() => expect(productsApi.remove).toHaveBeenCalledWith(1));
    });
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

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import TodayView from "./TodayView";
import { appointmentsApi, type Appointment } from "@/lib/calendarApi";
import { financeApi, type BusinessReport } from "@/lib/financeApi";
import { vouchersApi, type VoucherWithClient } from "@/lib/vouchersApi";
import { productsApi, type Product } from "@/lib/productsApi";

vi.mock("@/lib/calendarApi", () => ({
  appointmentsApi: { list: vi.fn() },
}));
vi.mock("@/lib/financeApi", () => ({
  financeApi: { getReport: vi.fn() },
}));
vi.mock("@/lib/vouchersApi", () => ({
  vouchersApi: { listAll: vi.fn() },
}));
vi.mock("@/lib/productsApi", () => ({
  productsApi: { list: vi.fn() },
}));

const report: BusinessReport = {
  period: "today",
  label: "dziś",
  income_pln: 480,
  visit_count: 2,
  expenses_pln: 0,
  net_pln: 480,
  upcoming_appointments: 3,
};

const appointments: Appointment[] = [
  {
    id: 1,
    client_id: 1,
    client_name: "Katarzyna Wiśniewska",
    treatment_type_id: 1,
    treatment_name: "Mezoterapia igłowa",
    scheduled_at: "2099-01-01T14:30:00",
    status: "confirmed",
    price_charged_pln: 300,
    paid_via_voucher_id: null,
    note: null,
    booking_sms_sent_at: null,
    reminder_sent_at: null,
  },
  {
    id: 2,
    client_id: 2,
    client_name: "Ewa Nowicka",
    treatment_type_id: 2,
    treatment_name: "Mikrodermabrazja",
    scheduled_at: "2099-01-01T10:00:00",
    status: "completed",
    price_charged_pln: 200,
    paid_via_voucher_id: null,
    note: null,
    booking_sms_sent_at: null,
    reminder_sent_at: null,
  },
];

const vouchers: VoucherWithClient[] = [
  {
    id: 1,
    client_id: 1,
    client_name: "Katarzyna Wiśniewska",
    description: "Pakiet 5 zabiegów",
    amount_total_pln: 1000,
    amount_remaining_pln: 400,
    purchased_at: "2098-01-01T00:00:00",
  },
];

const products: Product[] = [
  { id: 1, name: "Szampon regenerujący", cost_pln: 10, price_pln: 30, quantity: 2, low_stock_threshold: 3, active: true, created_at: "2098-01-01T00:00:00" },
  { id: 2, name: "Krem nawilżający", cost_pln: 15, price_pln: 40, quantity: 10, low_stock_threshold: 3, active: true, created_at: "2098-01-01T00:00:00" },
];

describe("TodayView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2099-01-01T13:45:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the next upcoming appointment with a countdown", async () => {
    vi.mocked(appointmentsApi.list).mockResolvedValue(appointments);
    vi.mocked(financeApi.getReport).mockResolvedValue(report);
    vi.mocked(vouchersApi.listAll).mockResolvedValue(vouchers);
    vi.mocked(productsApi.list).mockResolvedValue(products);

    render(<TodayView />);

    const heroLabel = await screen.findByText("Najbliższa wizyta");
    const hero = heroLabel.closest("section") as HTMLElement;
    expect(within(hero).getByText("Katarzyna Wiśniewska")).toBeInTheDocument();
    expect(within(hero).getByText("Mezoterapia igłowa")).toBeInTheDocument();
    expect(within(hero).getByText("14:30")).toBeInTheDocument();
    expect(within(hero).getByText("za 45 min")).toBeInTheDocument();
  });

  it("shows today's stats derived from the fetched data", async () => {
    vi.mocked(appointmentsApi.list).mockResolvedValue(appointments);
    vi.mocked(financeApi.getReport).mockResolvedValue(report);
    vi.mocked(vouchersApi.listAll).mockResolvedValue(vouchers);
    vi.mocked(productsApi.list).mockResolvedValue(products);

    render(<TodayView />);
    await screen.findByText("Najbliższa wizyta");

    expect(screen.getByText("480.00 zł")).toBeInTheDocument();
    expect(screen.getByText("1 wykonane · 1 zaplanowane")).toBeInTheDocument();
    expect(screen.getByText("400.00 zł do wykorzystania")).toBeInTheDocument();
  });

  it("lists low-stock products and omits the section when none are low", async () => {
    vi.mocked(appointmentsApi.list).mockResolvedValue([]);
    vi.mocked(financeApi.getReport).mockResolvedValue(report);
    vi.mocked(vouchersApi.listAll).mockResolvedValue([]);
    vi.mocked(productsApi.list).mockResolvedValue(products);

    render(<TodayView />);

    expect(await screen.findByText("Szampon regenerujący")).toBeInTheDocument();
    expect(screen.getByText("zostało 2 szt.")).toBeInTheDocument();
    expect(screen.queryByText("Krem nawilżający")).not.toBeInTheDocument();
  });

  it("shows a friendly empty state when nothing is scheduled today", async () => {
    vi.mocked(appointmentsApi.list).mockResolvedValue([]);
    vi.mocked(financeApi.getReport).mockResolvedValue({ ...report, income_pln: 0, visit_count: 0 });
    vi.mocked(vouchersApi.listAll).mockResolvedValue([]);
    vi.mocked(productsApi.list).mockResolvedValue([]);

    render(<TodayView />);

    expect(await screen.findByText("Brak kolejnych wizyt dziś.")).toBeInTheDocument();
    expect(screen.getByText("Brak wizyt zaplanowanych na dziś.")).toBeInTheDocument();
  });

  it("links quick actions to the right tabs", async () => {
    vi.mocked(appointmentsApi.list).mockResolvedValue([]);
    vi.mocked(financeApi.getReport).mockResolvedValue(report);
    vi.mocked(vouchersApi.listAll).mockResolvedValue([]);
    vi.mocked(productsApi.list).mockResolvedValue([]);

    render(<TodayView />);
    await screen.findByText("Brak kolejnych wizyt dziś.");

    expect(screen.getByRole("link", { name: "+ Nowa klientka" })).toHaveAttribute("href", "/clients");
    expect(screen.getByRole("link", { name: "+ Wizyta" })).toHaveAttribute("href", "/calendar");
    expect(screen.getByRole("link", { name: "+ Dochód / koszt" })).toHaveAttribute("href", "/income");
  });

  it("shows an error banner when a request fails", async () => {
    vi.mocked(appointmentsApi.list).mockRejectedValue(new Error("Nie udało się wczytać wizyt"));
    vi.mocked(financeApi.getReport).mockResolvedValue(report);
    vi.mocked(vouchersApi.listAll).mockResolvedValue([]);
    vi.mocked(productsApi.list).mockResolvedValue([]);

    render(<TodayView />);

    expect(await screen.findByText("Nie udało się wczytać wizyt")).toBeInTheDocument();
  });
});

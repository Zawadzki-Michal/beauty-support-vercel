import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import CalendarView from "./CalendarView";
import { appointmentsApi, treatmentTypesApi, type Appointment, type TreatmentType } from "@/lib/calendarApi";
import { clientsApi, type Client } from "@/lib/clientsApi";
import { smsApi } from "@/lib/smsApi";
import { vouchersApi, type ClientVoucher } from "@/lib/vouchersApi";

const push = vi.fn();
const replace = vi.fn();
let searchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
  useSearchParams: () => searchParams,
}));

vi.mock("@/lib/calendarApi", () => ({
  appointmentsApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
  treatmentTypesApi: {
    list: vi.fn(),
  },
}));

vi.mock("@/lib/clientsApi", () => ({
  clientsApi: {
    list: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock("@/lib/smsApi", () => ({
  smsApi: {
    tomorrowCandidates: vi.fn(),
    sendTomorrowReminders: vi.fn(),
    sendForAppointment: vi.fn(),
  },
}));

vi.mock("@/lib/vouchersApi", () => ({
  vouchersApi: {
    listForClient: vi.fn(),
    redeem: vi.fn(),
  },
}));

const clients: Client[] = [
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
];

const treatments: TreatmentType[] = [{ id: 1, name: "Manicure", price_pln: 100, duration_minutes: 45, active: true }];

function todayAt(hour: number, minute = 0): string {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(hour)}:${pad(minute)}:00`;
}

const appointment: Appointment = {
  id: 42,
  client_id: 1,
  client_name: "Anna Nowak",
  treatment_type_id: 1,
  treatment_name: "Manicure",
  scheduled_at: todayAt(10),
  status: "scheduled",
  price_charged_pln: null,
  paid_via_voucher_id: null,
  note: null,
  booking_sms_sent_at: null,
  reminder_sent_at: null,
};

const onViewClient = vi.fn();

function mockDefaults() {
  vi.mocked(appointmentsApi.list).mockResolvedValue([appointment]);
  vi.mocked(treatmentTypesApi.list).mockResolvedValue(treatments);
  vi.mocked(clientsApi.list).mockResolvedValue(clients);
  vi.mocked(vouchersApi.listForClient).mockResolvedValue([]);
}

describe("CalendarView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    searchParams = new URLSearchParams();
    mockDefaults();
  });

  it("loads today's appointments in day view by default", async () => {
    render(<CalendarView onViewClient={onViewClient} />);

    expect(await screen.findByText(/Anna Nowak/)).toBeInTheDocument();
    expect(appointmentsApi.list).toHaveBeenCalled();
  });

  it("shows an error banner when appointments fail to load", async () => {
    vi.mocked(appointmentsApi.list).mockRejectedValue(new Error("Nie udało się wczytać wizyt"));
    render(<CalendarView onViewClient={onViewClient} />);

    expect(await screen.findByText("Nie udało się wczytać wizyt")).toBeInTheDocument();
  });

  it("switches between day, week and month views", async () => {
    const user = userEvent.setup();
    render(<CalendarView onViewClient={onViewClient} />);
    await screen.findByText(/Anna Nowak/);

    await user.click(screen.getByRole("button", { name: "Tydzień" }));
    await waitFor(() => expect(appointmentsApi.list).toHaveBeenCalledTimes(2));

    await user.click(screen.getByRole("button", { name: "Miesiąc" }));
    await waitFor(() => expect(appointmentsApi.list).toHaveBeenCalledTimes(3));
  });

  it("opens the appointment modal when an appointment is clicked and shows its details", async () => {
    const user = userEvent.setup();
    render(<CalendarView onViewClient={onViewClient} />);
    await screen.findByText(/Anna Nowak/);

    await user.click(screen.getByText(/Anna Nowak/));

    expect(await screen.findByRole("heading", { name: "Anna Nowak" })).toBeInTheDocument();
    expect(screen.getByText("Zaplanowana")).toBeInTheDocument();
  });

  it("shows a voucher badge in the day view and modal for a voucher-paid visit", async () => {
    vi.mocked(appointmentsApi.list).mockResolvedValue([{ ...appointment, status: "completed", paid_via_voucher_id: 7 }]);
    const user = userEvent.setup();
    render(<CalendarView onViewClient={onViewClient} />);

    expect(await screen.findByText(/Anna Nowak 🎟️/)).toBeInTheDocument();

    await user.click(screen.getByText(/Anna Nowak/));
    await screen.findByRole("heading", { name: "Anna Nowak" });

    expect(screen.getByText("🎟️ Voucher")).toBeInTheDocument();
  });

  it("confirms a scheduled appointment from the modal", async () => {
    vi.mocked(appointmentsApi.update).mockResolvedValue({ ...appointment, status: "confirmed" });
    const user = userEvent.setup();
    render(<CalendarView onViewClient={onViewClient} />);
    await screen.findByText(/Anna Nowak/);
    await user.click(screen.getByText(/Anna Nowak/));
    await screen.findByRole("heading", { name: "Anna Nowak" });

    await user.click(screen.getByRole("button", { name: "✓ Potwierdź" }));

    await waitFor(() => expect(appointmentsApi.update).toHaveBeenCalledWith(42, { status: "confirmed" }));
  });

  it("navigates to the client profile from the modal", async () => {
    const user = userEvent.setup();
    render(<CalendarView onViewClient={onViewClient} />);
    await screen.findByText(/Anna Nowak/);
    await user.click(screen.getByText(/Anna Nowak/));
    await screen.findByRole("heading", { name: "Anna Nowak" });

    await user.click(screen.getByRole("button", { name: "👤 Zobacz profil klientki" }));

    expect(onViewClient).toHaveBeenCalledWith(1);
  });

  it("deletes an appointment after confirmation", async () => {
    vi.mocked(appointmentsApi.remove).mockResolvedValue({ ok: true });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    render(<CalendarView onViewClient={onViewClient} />);
    await screen.findByText(/Anna Nowak/);
    await user.click(screen.getByText(/Anna Nowak/));
    await screen.findByRole("heading", { name: "Anna Nowak" });

    await user.click(screen.getByRole("button", { name: "🗑️ Usuń" }));

    expect(window.confirm).toHaveBeenCalledWith("Usunąć wizytę: Anna Nowak — Manicure?");
    await waitFor(() => expect(appointmentsApi.remove).toHaveBeenCalledWith(42));
  });

  it("adds a new client inline from the client picker and selects them", async () => {
    const newClient: Client = {
      id: 2,
      name: "Basia Kot",
      phone: "600 111 222",
      has_whatsapp: false,
      facebook_handle: null,
      preferred_channel: "sms",
      notes: null,
      created_at: "2026-01-02T00:00:00Z",
    };
    vi.mocked(clientsApi.create).mockResolvedValue(newClient);
    const user = userEvent.setup();
    render(<CalendarView onViewClient={onViewClient} />);
    await screen.findByText(/Anna Nowak/);

    await user.click(screen.getByRole("button", { name: "+ Nowa wizyta" }));
    await user.click(screen.getByPlaceholderText("🔍 Szukaj klientki…"));
    await user.click(screen.getByRole("button", { name: "+ Dodaj nową klientkę" }));

    await user.type(screen.getByPlaceholderText("Imię i nazwisko"), "Basia Kot");
    await user.type(screen.getByPlaceholderText("Telefon"), "600 111 222");
    await user.click(screen.getByRole("button", { name: "Dodaj" }));

    await waitFor(() => expect(clientsApi.create).toHaveBeenCalledWith({ name: "Basia Kot", phone: "600 111 222" }));
    expect(await screen.findByDisplayValue("Basia Kot")).toBeInTheDocument();
  });

  it("opens the tomorrow-reminders popup and sends reminders", async () => {
    vi.mocked(smsApi.tomorrowCandidates).mockResolvedValue([
      { appointment_id: 42, client_id: 1, client_name: "Anna Nowak", treatment_name: "Manicure", scheduled_at: todayAt(10) },
    ]);
    vi.mocked(smsApi.sendTomorrowReminders).mockResolvedValue({ sent: 1, failed: 0, skipped_already_sent: 0, total: 1 });
    const user = userEvent.setup();
    render(<CalendarView onViewClient={onViewClient} />);
    await screen.findByText(/Anna Nowak/);

    await user.click(screen.getByRole("button", { name: "💬 Przypomnienia na jutro" }));
    expect(await screen.findByText(/Odznacz, komu nie chcesz wysłać/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Wyślij \(1\)/ }));

    await waitFor(() => expect(smsApi.sendTomorrowReminders).toHaveBeenCalledWith([42]));
    expect(await screen.findByText(/Wysłano 1/)).toBeInTheDocument();
  });

  describe("completing an appointment", () => {
    it("falls back to the price prompt when the client has no active vouchers", async () => {
      vi.mocked(appointmentsApi.update).mockResolvedValue({ ...appointment, status: "completed", price_charged_pln: 100 });
      vi.spyOn(window, "prompt").mockReturnValue("100");
      const user = userEvent.setup();
      render(<CalendarView onViewClient={onViewClient} />);
      await screen.findByText(/Anna Nowak/);
      await user.click(screen.getByText(/Anna Nowak/));
      await screen.findByRole("heading", { name: "Anna Nowak" });

      await user.click(screen.getByRole("button", { name: "✓ Wykonana" }));

      expect(window.prompt).toHaveBeenCalledWith("Ile pobrano za wizytę (zł)?");
      await waitFor(() =>
        expect(appointmentsApi.update).toHaveBeenCalledWith(42, { status: "completed", price_charged_pln: 100 })
      );
    });

    it("offers a payment choice when the client has an active voucher, and completes via voucher", async () => {
      const voucher: ClientVoucher = {
        id: 7,
        client_id: 1,
        description: "Pakiet 5 zabiegów",
        amount_total_pln: 500,
        amount_remaining_pln: 300,
        purchased_at: "2026-01-01T00:00:00Z",
      };
      vi.mocked(vouchersApi.listForClient).mockResolvedValue([voucher]);
      vi.mocked(vouchersApi.redeem).mockResolvedValue({ ...voucher, amount_remaining_pln: 200 });
      vi.mocked(appointmentsApi.update).mockResolvedValue({
        ...appointment,
        status: "completed",
        price_charged_pln: 100,
        paid_via_voucher_id: 7,
      });
      const user = userEvent.setup();
      render(<CalendarView onViewClient={onViewClient} />);
      await screen.findByText(/Anna Nowak/);
      await user.click(screen.getByText(/Anna Nowak/));
      await screen.findByRole("heading", { name: "Anna Nowak" });

      await user.click(screen.getByRole("button", { name: "✓ Wykonana" }));
      expect(await screen.findByText("Jak zapłacono?")).toBeInTheDocument();

      const [voucherAmountInput] = screen.getAllByPlaceholderText("Kwota (zł)");
      await user.type(voucherAmountInput, "100");
      await user.click(screen.getByRole("button", { name: "Voucherem" }));

      await waitFor(() =>
        expect(vouchersApi.redeem).toHaveBeenCalledWith(1, 7, 100, expect.stringContaining("Manicure"), 42)
      );
      await waitFor(() =>
        expect(appointmentsApi.update).toHaveBeenCalledWith(42, {
          status: "completed",
          price_charged_pln: 100,
          paid_via_voucher_id: 7,
        })
      );
    });

    it("completes with cash from the payment-choice modal when the client has a voucher but pays another way", async () => {
      const voucher: ClientVoucher = {
        id: 7,
        client_id: 1,
        description: "Pakiet 5 zabiegów",
        amount_total_pln: 500,
        amount_remaining_pln: 300,
        purchased_at: "2026-01-01T00:00:00Z",
      };
      vi.mocked(vouchersApi.listForClient).mockResolvedValue([voucher]);
      vi.mocked(appointmentsApi.update).mockResolvedValue({
        ...appointment,
        status: "completed",
        price_charged_pln: 100,
        paid_via_voucher_id: null,
      });
      const user = userEvent.setup();
      render(<CalendarView onViewClient={onViewClient} />);
      await screen.findByText(/Anna Nowak/);
      await user.click(screen.getByText(/Anna Nowak/));
      await screen.findByRole("heading", { name: "Anna Nowak" });

      await user.click(screen.getByRole("button", { name: "✓ Wykonana" }));
      expect(await screen.findByText("Jak zapłacono?")).toBeInTheDocument();

      const [, cashAmountInput] = screen.getAllByPlaceholderText("Kwota (zł)");
      await user.type(cashAmountInput, "100");
      await user.click(screen.getByRole("button", { name: "Gotówką" }));

      expect(vouchersApi.redeem).not.toHaveBeenCalled();
      await waitFor(() =>
        expect(appointmentsApi.update).toHaveBeenCalledWith(42, {
          status: "completed",
          price_charged_pln: 100,
          paid_via_voucher_id: null,
        })
      );
    });
  });
});

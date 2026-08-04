import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import VoucherDetailModal from "./VoucherDetailModal";
import { vouchersApi, type ClientVoucher } from "@/lib/vouchersApi";

vi.mock("@/lib/vouchersApi", () => ({
  vouchersApi: {
    listRedemptions: vi.fn(),
    redeem: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));

const voucher: ClientVoucher = {
  id: 5,
  client_id: 1,
  description: "Pakiet 5 zabiegów",
  amount_total_pln: 500,
  amount_remaining_pln: 300,
  purchased_at: "2026-01-01T00:00:00Z",
};

const onClose = vi.fn();
const onChanged = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
});

describe("VoucherDetailModal", () => {
  it("shows the redemption history once loaded", async () => {
    vi.mocked(vouchersApi.listRedemptions).mockResolvedValue([
      { id: 1, voucher_id: 5, appointment_id: null, amount_pln: 40, note: "wizyta 12.08", redeemed_at: "2026-01-05T10:00:00Z" },
    ]);
    render(<VoucherDetailModal voucher={voucher} onClose={onClose} onChanged={onChanged} />);

    expect(await screen.findByText("wizyta 12.08")).toBeInTheDocument();
    expect(screen.getByText("-40.00 zł")).toBeInTheDocument();
  });

  it("shows an empty state when there's no history", async () => {
    vi.mocked(vouchersApi.listRedemptions).mockResolvedValue([]);
    render(<VoucherDetailModal voucher={voucher} onClose={onClose} onChanged={onChanged} />);

    expect(await screen.findByText("Brak wpisów.")).toBeInTheDocument();
  });

  it("adds a new redemption and refreshes both the balance and history", async () => {
    vi.mocked(vouchersApi.listRedemptions).mockResolvedValue([]);
    vi.mocked(vouchersApi.redeem).mockResolvedValue({ ...voucher, amount_remaining_pln: 260 });
    const user = userEvent.setup();
    render(<VoucherDetailModal voucher={voucher} onClose={onClose} onChanged={onChanged} />);
    await screen.findByText("Brak wpisów.");

    await user.type(screen.getByPlaceholderText("Kwota (zł)"), "40");
    await user.type(screen.getByPlaceholderText("np. wizyta 12.08"), "wizyta");
    await user.click(screen.getByRole("button", { name: "Zapisz wykorzystanie" }));

    await waitFor(() => expect(vouchersApi.redeem).toHaveBeenCalledWith(1, 5, 40, "wizyta"));
    expect(await screen.findByText("260.00 zł")).toBeInTheDocument();
    expect(onChanged).toHaveBeenCalled();
  });

  it("hides the add-usage form once the voucher is fully spent", async () => {
    vi.mocked(vouchersApi.listRedemptions).mockResolvedValue([]);
    render(
      <VoucherDetailModal voucher={{ ...voucher, amount_remaining_pln: 0 }} onClose={onClose} onChanged={onChanged} />
    );
    await screen.findByText("Brak wpisów.");

    expect(screen.queryByPlaceholderText("Kwota (zł)")).not.toBeInTheDocument();
  });

  it("shows an error message when redeeming fails", async () => {
    vi.mocked(vouchersApi.listRedemptions).mockResolvedValue([]);
    vi.mocked(vouchersApi.redeem).mockRejectedValue(new Error("Kwota przekracza pozostałe środki na voucherze."));
    const user = userEvent.setup();
    render(<VoucherDetailModal voucher={voucher} onClose={onClose} onChanged={onChanged} />);
    await screen.findByText("Brak wpisów.");

    await user.type(screen.getByPlaceholderText("Kwota (zł)"), "100");
    await user.click(screen.getByRole("button", { name: "Zapisz wykorzystanie" }));

    expect(await screen.findByText("Kwota przekracza pozostałe środki na voucherze.")).toBeInTheDocument();
  });

  it("edits the description and amounts", async () => {
    vi.mocked(vouchersApi.listRedemptions).mockResolvedValue([]);
    vi.mocked(vouchersApi.update).mockResolvedValue({ ...voucher, description: "Pakiet 3 zabiegów", amount_remaining_pln: 200 });
    const user = userEvent.setup();
    render(<VoucherDetailModal voucher={voucher} onClose={onClose} onChanged={onChanged} />);
    await screen.findByText("Brak wpisów.");

    await user.click(screen.getByLabelText("Edytuj voucher"));
    const descriptionInput = screen.getByDisplayValue("Pakiet 5 zabiegów");
    await user.clear(descriptionInput);
    await user.type(descriptionInput, "Pakiet 3 zabiegów");
    await user.click(screen.getByRole("button", { name: "Zapisz zmiany" }));

    await waitFor(() =>
      expect(vouchersApi.update).toHaveBeenCalledWith(1, 5, {
        description: "Pakiet 3 zabiegów",
        amount_total_pln: 500,
        amount_remaining_pln: 300,
      })
    );
    expect(await screen.findByText((_, el) => el?.tagName === "H2" && el.textContent === "🎟️ Pakiet 3 zabiegów")).toBeInTheDocument();
  });

  it("deletes the voucher after confirming", async () => {
    vi.mocked(vouchersApi.listRedemptions).mockResolvedValue([]);
    vi.mocked(vouchersApi.remove).mockResolvedValue({ ok: true });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    render(<VoucherDetailModal voucher={voucher} onClose={onClose} onChanged={onChanged} />);
    await screen.findByText("Brak wpisów.");

    await user.click(screen.getByRole("button", { name: "Usuń voucher" }));

    expect(window.confirm).toHaveBeenCalledWith('Usunąć voucher "Pakiet 5 zabiegów"?');
    await waitFor(() => expect(vouchersApi.remove).toHaveBeenCalledWith(1, 5));
    expect(onChanged).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("shows an error and keeps the modal open when deletion fails", async () => {
    vi.mocked(vouchersApi.listRedemptions).mockResolvedValue([]);
    vi.mocked(vouchersApi.remove).mockRejectedValue(new Error("Nie udało się usunąć vouchera."));
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    render(<VoucherDetailModal voucher={voucher} onClose={onClose} onChanged={onChanged} />);
    await screen.findByText("Brak wpisów.");

    await user.click(screen.getByRole("button", { name: "Usuń voucher" }));

    expect(await screen.findByText("Nie udało się usunąć vouchera.")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

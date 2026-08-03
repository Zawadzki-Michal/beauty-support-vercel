import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import ClientsView from "./ClientsView";
import { clientsApi, type Client, type ClientDetail } from "@/lib/clientsApi";
import { documentsApi } from "@/lib/documentsApi";
import { smsApi } from "@/lib/smsApi";
import { vouchersApi, type ClientVoucher } from "@/lib/vouchersApi";
import { clientPhotosApi } from "@/lib/clientPhotosApi";
import { productsApi, type ProductSaleWithProduct } from "@/lib/productsApi";

const push = vi.fn();
const replace = vi.fn();
let searchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
  useSearchParams: () => searchParams,
}));

vi.mock("@/lib/clientsApi", () => ({
  clientsApi: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock("@/lib/documentsApi", () => ({
  documentsApi: {
    listTemplates: vi.fn(),
    listClientDocuments: vi.fn(),
    signClientDocument: vi.fn(),
    removeClientDocument: vi.fn(),
    clientDocumentFileUrl: vi.fn((clientId: number, id: number) => `/api/clients/${clientId}/documents/${id}/file`),
  },
}));

vi.mock("@/lib/smsApi", () => ({
  smsApi: {
    clientLog: vi.fn(),
    sendToClient: vi.fn(),
  },
}));

vi.mock("@/lib/vouchersApi", () => ({
  vouchersApi: {
    listForClient: vi.fn(),
    create: vi.fn(),
    remove: vi.fn(),
    redeem: vi.fn(),
    listRedemptions: vi.fn(),
  },
}));

vi.mock("@/lib/clientPhotosApi", () => ({
  clientPhotosApi: {
    list: vi.fn(),
    upload: vi.fn(),
    remove: vi.fn(),
    fileUrl: vi.fn((clientId: number, id: number) => `/api/clients/${clientId}/photos/${id}/file`),
  },
}));

vi.mock("@/lib/productsApi", () => ({
  productsApi: {
    salesForClient: vi.fn(),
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
  {
    id: 2,
    name: "Basia Kowalska",
    phone: "600 111 222",
    has_whatsapp: false,
    facebook_handle: null,
    preferred_channel: "sms",
    notes: null,
    created_at: "2026-01-02T00:00:00Z",
  },
];

const clientDetail: ClientDetail = {
  ...clients[0],
  appointments: [
    {
      id: 100,
      treatment_name: "Manicure",
      scheduled_at: "2099-01-01T10:00:00",
      status: "scheduled",
      price_charged_pln: null,
      paid_via_voucher_id: null,
    },
  ],
};

function mockDefaults() {
  vi.mocked(clientsApi.list).mockResolvedValue(clients);
  vi.mocked(clientsApi.get).mockResolvedValue(clientDetail);
  vi.mocked(documentsApi.listClientDocuments).mockResolvedValue([]);
  vi.mocked(documentsApi.listTemplates).mockResolvedValue([]);
  vi.mocked(smsApi.clientLog).mockResolvedValue([]);
  vi.mocked(vouchersApi.listForClient).mockResolvedValue([]);
  vi.mocked(clientPhotosApi.list).mockResolvedValue([]);
  vi.mocked(productsApi.salesForClient).mockResolvedValue([]);
}

describe("ClientsView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    searchParams = new URLSearchParams();
    mockDefaults();
  });

  it("renders the client list once loaded", async () => {
    render(<ClientsView />);

    expect(await screen.findByText("Anna Nowak")).toBeInTheDocument();
    expect(screen.getByText("Basia Kowalska")).toBeInTheDocument();
  });

  it("shows an error banner when the client list fails to load", async () => {
    vi.mocked(clientsApi.list).mockRejectedValue(new Error("Nie udało się wczytać klientek"));
    render(<ClientsView />);

    expect(await screen.findByText("Nie udało się wczytać klientek")).toBeInTheDocument();
  });

  it("re-fetches the list with the search query", async () => {
    const user = userEvent.setup();
    render(<ClientsView />);
    await screen.findByText("Anna Nowak");

    await user.type(screen.getByPlaceholderText("🔍 Szukaj klientki…"), "Basia");

    await waitFor(() => expect(clientsApi.list).toHaveBeenCalledWith("Basia"));
  });

  it("opens the add-client form, submits it and selects the newly created client", async () => {
    vi.mocked(clientsApi.create).mockResolvedValue({ ...clients[0], id: 3, name: "Nowa Klientka" });
    const user = userEvent.setup();
    render(<ClientsView />);
    await screen.findByText("Anna Nowak");

    await user.click(screen.getByRole("button", { name: "+ Nowa klientka" }));
    expect(screen.getByText("Nowa klientka")).toBeInTheDocument();

    const [nameInput, phoneInput] = screen
      .getAllByRole("textbox")
      .filter((el) => (el as HTMLInputElement).placeholder !== "🔍 Szukaj klientki…");
    await user.type(nameInput, "Nowa Klientka");
    await user.type(phoneInput, "700 000 000");
    await user.click(screen.getByRole("button", { name: "Zapisz" }));

    await waitFor(() =>
      expect(clientsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Nowa Klientka", phone: "700 000 000" })
      )
    );
    await waitFor(() => expect(clientsApi.get).toHaveBeenCalledWith(3));
  });

  it("shows client details, including upcoming appointments, when a client is selected", async () => {
    const user = userEvent.setup();
    render(<ClientsView />);
    await screen.findByText("Anna Nowak");

    await user.click(screen.getByText("Anna Nowak"));

    expect(await screen.findByRole("heading", { name: "Anna Nowak" })).toBeInTheDocument();
    expect(screen.getByText("Manicure")).toBeInTheDocument();
    expect(smsApi.clientLog).toHaveBeenCalledWith(1);
  });

  it("shows a voucher badge on appointment history rows paid via a voucher", async () => {
    vi.mocked(clientsApi.get).mockResolvedValue({
      ...clientDetail,
      appointments: [{ ...clientDetail.appointments[0], status: "completed", paid_via_voucher_id: 7 }],
    });
    const user = userEvent.setup();
    render(<ClientsView />);
    await screen.findByText("Anna Nowak");

    await user.click(screen.getByText("Anna Nowak"));
    await screen.findByRole("heading", { name: "Anna Nowak" });

    expect(screen.getByText("🎟️")).toBeInTheDocument();
  });

  it("selects the client referenced by the ?focus= deep link and clears it", async () => {
    searchParams = new URLSearchParams("focus=1");
    render(<ClientsView />);

    expect(await screen.findByRole("heading", { name: "Anna Nowak" })).toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith("/clients");
  });

  it("deletes the selected client after confirmation", async () => {
    vi.mocked(clientsApi.remove).mockResolvedValue({ ok: true });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    render(<ClientsView />);
    await screen.findByText("Anna Nowak");
    await user.click(screen.getByText("Anna Nowak"));
    await screen.findByRole("heading", { name: "Anna Nowak" });

    await user.click(screen.getByRole("button", { name: "Usuń klientkę" }));

    expect(window.confirm).toHaveBeenCalledWith("Usunąć klientkę Anna Nowak?");
    await waitFor(() => expect(clientsApi.remove).toHaveBeenCalledWith(1));
  });

  describe("vouchers", () => {
    const voucher: ClientVoucher = {
      id: 5,
      client_id: 1,
      description: "Pakiet 5 zabiegów",
      amount_total_pln: 500,
      amount_remaining_pln: 300,
      purchased_at: "2026-01-01T00:00:00Z",
    };

    it("adds a new voucher through the modal", async () => {
      vi.mocked(vouchersApi.create).mockResolvedValue(voucher);
      const user = userEvent.setup();
      render(<ClientsView />);
      await screen.findByText("Anna Nowak");
      await user.click(screen.getByText("Anna Nowak"));
      await screen.findByRole("heading", { name: "Anna Nowak" });

      await user.click(screen.getByRole("button", { name: "+ Nowy voucher" }));
      await user.type(screen.getByPlaceholderText("np. Pakiet 5 zabiegów NANOFRAX"), "Pakiet 5 zabiegów");
      await user.type(screen.getByRole("spinbutton"), "500");
      await user.click(screen.getByRole("button", { name: "Zapisz voucher" }));

      await waitFor(() => expect(vouchersApi.create).toHaveBeenCalledWith(1, "Pakiet 5 zabiegów", 500));
    });

    it("redeems part of a voucher's balance from the detail modal", async () => {
      vi.mocked(vouchersApi.listForClient).mockResolvedValue([voucher]);
      vi.mocked(vouchersApi.listRedemptions).mockResolvedValue([]);
      vi.mocked(vouchersApi.redeem).mockResolvedValue({ ...voucher, amount_remaining_pln: 260 });
      const user = userEvent.setup();
      render(<ClientsView />);
      await screen.findByText("Anna Nowak");
      await user.click(screen.getByText("Anna Nowak"));
      await screen.findByText("Pakiet 5 zabiegów");

      await user.click(screen.getByText("Pakiet 5 zabiegów"));
      await screen.findByText("Historia wykorzystania");
      await user.type(screen.getByPlaceholderText("np. wizyta 12.08"), "wizyta");
      await user.type(screen.getByPlaceholderText("Kwota (zł)"), "40");
      await user.click(screen.getByRole("button", { name: "Zapisz wykorzystanie" }));

      await waitFor(() => expect(vouchersApi.redeem).toHaveBeenCalledWith(1, 5, 40, "wizyta"));
    });

    it("deletes a voucher after confirming", async () => {
      vi.mocked(vouchersApi.listForClient).mockResolvedValue([voucher]);
      vi.mocked(vouchersApi.remove).mockResolvedValue({ ok: true });
      vi.spyOn(window, "confirm").mockReturnValue(true);
      const user = userEvent.setup();
      render(<ClientsView />);
      await screen.findByText("Anna Nowak");
      await user.click(screen.getByText("Anna Nowak"));
      await screen.findByText("Pakiet 5 zabiegów");

      await user.click(screen.getByRole("button", { name: "Usuń" }));

      expect(window.confirm).toHaveBeenCalledWith('Usunąć voucher "Pakiet 5 zabiegów"?');
      await waitFor(() => expect(vouchersApi.remove).toHaveBeenCalledWith(1, 5));
    });
  });

  describe("photos", () => {
    it("uploads a photo through the modal", async () => {
      vi.mocked(clientPhotosApi.upload).mockResolvedValue({
        id: 1,
        client_id: 1,
        appointment_id: null,
        kind: "before",
        caption: null,
        created_at: "2026-01-01T00:00:00Z",
      });
      const user = userEvent.setup();
      render(<ClientsView />);
      await screen.findByText("Anna Nowak");
      await user.click(screen.getByText("Anna Nowak"));
      await screen.findByRole("heading", { name: "Anna Nowak" });

      await user.click(screen.getByRole("button", { name: "+ Dodaj zdjęcie" }));
      const file = new File(["x"], "twarz.jpg", { type: "image/jpeg" });
      const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
      await user.upload(fileInput, file);
      await user.click(screen.getByRole("button", { name: "Dodaj" }));

      await waitFor(() => expect(clientPhotosApi.upload).toHaveBeenCalledWith(1, "before", file, undefined));
    });

    it("shows uploaded photos with their kind badge", async () => {
      vi.mocked(clientPhotosApi.list).mockResolvedValue([
        { id: 1, client_id: 1, appointment_id: null, kind: "after", caption: null, created_at: "2026-01-01T00:00:00Z" },
      ]);
      const user = userEvent.setup();
      render(<ClientsView />);
      await screen.findByText("Anna Nowak");
      await user.click(screen.getByText("Anna Nowak"));

      expect(await screen.findByText("Po")).toBeInTheDocument();
    });

    it("deletes a photo after confirming", async () => {
      vi.mocked(clientPhotosApi.list).mockResolvedValue([
        { id: 1, client_id: 1, appointment_id: null, kind: "before", caption: null, created_at: "2026-01-01T00:00:00Z" },
      ]);
      vi.mocked(clientPhotosApi.remove).mockResolvedValue({ ok: true });
      vi.spyOn(window, "confirm").mockReturnValue(true);
      const user = userEvent.setup();
      render(<ClientsView />);
      await screen.findByText("Anna Nowak");
      await user.click(screen.getByText("Anna Nowak"));
      await screen.findByText("Przed");

      await user.click(screen.getByRole("button", { name: "Usuń zdjęcie" }));

      expect(window.confirm).toHaveBeenCalledWith("Usunąć to zdjęcie?");
      await waitFor(() => expect(clientPhotosApi.remove).toHaveBeenCalledWith(1, 1));
    });
  });

  describe("purchased products", () => {
    it("shows purchased products on the client card", async () => {
      const sale: ProductSaleWithProduct = {
        id: 1,
        product_id: 5,
        client_id: 1,
        quantity: 2,
        price_charged_pln: 40,
        cost_pln_at_sale: 20,
        sold_at: "2026-01-05T10:00:00Z",
        note: null,
        product_name: "Szampon",
      };
      vi.mocked(productsApi.salesForClient).mockResolvedValue([sale]);
      const user = userEvent.setup();
      render(<ClientsView />);
      await screen.findByText("Anna Nowak");
      await user.click(screen.getByText("Anna Nowak"));

      expect(await screen.findByText("Szampon × 2")).toBeInTheDocument();
      expect(screen.getByText("80.00 zł")).toBeInTheDocument();
      expect(productsApi.salesForClient).toHaveBeenCalledWith(1);
    });

    it("shows an empty state when the client hasn't bought any products", async () => {
      const user = userEvent.setup();
      render(<ClientsView />);
      await screen.findByText("Anna Nowak");
      await user.click(screen.getByText("Anna Nowak"));

      expect(await screen.findByText("Brak zakupionych produktów.")).toBeInTheDocument();
    });
  });
});

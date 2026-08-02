import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import ClientsView from "./ClientsView";
import { clientsApi, type Client, type ClientDetail } from "@/lib/clientsApi";
import { documentsApi } from "@/lib/documentsApi";
import { smsApi } from "@/lib/smsApi";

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
    },
  ],
};

function mockDefaults() {
  vi.mocked(clientsApi.list).mockResolvedValue(clients);
  vi.mocked(clientsApi.get).mockResolvedValue(clientDetail);
  vi.mocked(documentsApi.listClientDocuments).mockResolvedValue([]);
  vi.mocked(documentsApi.listTemplates).mockResolvedValue([]);
  vi.mocked(smsApi.clientLog).mockResolvedValue([]);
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
});

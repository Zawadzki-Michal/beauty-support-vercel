import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import TreatmentsView from "./TreatmentsView";
import { treatmentTypesApi, type TreatmentType } from "@/lib/calendarApi";
import { documentsApi } from "@/lib/documentsApi";

vi.mock("@/lib/calendarApi", () => ({
  treatmentTypesApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
  calendarImportApi: {
    importUpcoming: vi.fn(),
    importHistory: vi.fn(),
    searchHistory: vi.fn(),
  },
}));

vi.mock("@/lib/documentsApi", () => ({
  documentsApi: {
    listTemplates: vi.fn(),
    uploadTemplate: vi.fn(),
    removeTemplate: vi.fn(),
    templateFileUrl: vi.fn((id: number) => `/api/documents/templates/${id}/file`),
  },
}));

const treatments: TreatmentType[] = [
  { id: 1, name: "NANOFRAX mikroigłowa", price_pln: 300, duration_minutes: 60, active: true },
  { id: 2, name: "NANOFRAX nanoigłowa", price_pln: 350, duration_minutes: 60, active: true },
  { id: 3, name: "Peeling chemiczny", price_pln: 200, duration_minutes: 30, active: true },
];

describe("TreatmentsView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(documentsApi.listTemplates).mockResolvedValue([]);
  });

  it("groups treatments by their shared name prefix and shows item counts", async () => {
    vi.mocked(treatmentTypesApi.list).mockResolvedValue(treatments);
    render(<TreatmentsView />);

    expect(await screen.findByText(/NANOFRAX/)).toBeInTheDocument();
    expect(screen.getByText("(2)")).toBeInTheDocument();
    expect(screen.getByText(/Peeling/)).toBeInTheDocument();
  });

  it("shows an error banner when loading the price list fails", async () => {
    vi.mocked(treatmentTypesApi.list).mockRejectedValue(new Error("Nie udało się wczytać cennika"));
    render(<TreatmentsView />);

    expect(await screen.findByText("Nie udało się wczytać cennika")).toBeInTheDocument();
  });

  it("expands a group to reveal its items on click", async () => {
    vi.mocked(treatmentTypesApi.list).mockResolvedValue(treatments);
    const user = userEvent.setup();
    render(<TreatmentsView />);
    await screen.findByText(/NANOFRAX/);

    expect(screen.queryByText("NANOFRAX mikroigłowa")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /NANOFRAX/ }));

    expect(screen.getByText("NANOFRAX mikroigłowa")).toBeInTheDocument();
    expect(screen.getByText("NANOFRAX nanoigłowa")).toBeInTheDocument();
  });

  it("auto-expands and filters groups while searching", async () => {
    vi.mocked(treatmentTypesApi.list).mockResolvedValue(treatments);
    const user = userEvent.setup();
    render(<TreatmentsView />);
    await screen.findByText(/NANOFRAX/);

    await user.type(screen.getByPlaceholderText("🔍 Szukaj zabiegu…"), "Peeling");

    expect(screen.getByText("Peeling chemiczny")).toBeInTheDocument();
    expect(screen.queryByText(/NANOFRAX/)).not.toBeInTheDocument();
  });

  it("adds a new treatment via the add form", async () => {
    vi.mocked(treatmentTypesApi.list).mockResolvedValue([]);
    vi.mocked(treatmentTypesApi.create).mockResolvedValue({
      id: 10,
      name: "Nowy zabieg",
      price_pln: 100,
      duration_minutes: 45,
      active: true,
    });
    const user = userEvent.setup();
    render(<TreatmentsView />);
    await screen.findByText("Brak zabiegów w cenniku.");

    await user.click(screen.getByRole("button", { name: "+ Nowy zabieg" }));
    await user.type(screen.getByPlaceholderText("Nazwa zabiegu"), "Nowy zabieg");
    await user.type(screen.getByPlaceholderText("Cena (zł)"), "100");
    await user.type(screen.getByPlaceholderText("Czas (min)"), "45");
    await user.click(screen.getByRole("button", { name: "Dodaj" }));

    await waitFor(() =>
      expect(treatmentTypesApi.create).toHaveBeenCalledWith({
        name: "Nowy zabieg",
        price_pln: 100,
        duration_minutes: 45,
      })
    );
  });

  it("removes a treatment after confirming", async () => {
    vi.mocked(treatmentTypesApi.list).mockResolvedValue(treatments);
    vi.mocked(treatmentTypesApi.remove).mockResolvedValue({ ok: true });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    render(<TreatmentsView />);
    await screen.findByText(/NANOFRAX/);

    await user.click(screen.getByRole("button", { name: /Peeling/ }));
    await user.click(screen.getByRole("button", { name: "Usuń" }));

    expect(window.confirm).toHaveBeenCalledWith('Usunąć zabieg "Peeling chemiczny" z cennika?');
    await waitFor(() => expect(treatmentTypesApi.remove).toHaveBeenCalledWith(3));
  });
});

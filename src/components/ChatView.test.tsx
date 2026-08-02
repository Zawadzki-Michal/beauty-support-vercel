import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import ChatView from "./ChatView";
import { chatApi, type ChatMessageEntry } from "@/lib/chatApi";

vi.mock("@/lib/chatApi", () => ({
  chatApi: {
    sessions: vi.fn(),
    createSession: vi.fn(),
    messages: vi.fn(),
    send: vi.fn(),
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = vi.fn();
});

describe("ChatView", () => {
  it("shows the empty-state hint when there are no sessions", async () => {
    vi.mocked(chatApi.sessions).mockResolvedValue([]);
    render(<ChatView />);

    expect(await screen.findByText(/dodaj klientkę Anna Nowak/)).toBeInTheDocument();
  });

  it("loads and renders messages from the most recent session", async () => {
    vi.mocked(chatApi.sessions).mockResolvedValue([{ id: 5, title: null, updated_at: "2026-08-01T10:00:00Z" }]);
    const history: ChatMessageEntry[] = [
      { id: 1, role: "user", content: "Cześć", created_at: "2026-08-01T10:00:00Z" },
      { id: 2, role: "assistant", content: "W czym mogę pomóc?", created_at: "2026-08-01T10:00:01Z" },
    ];
    vi.mocked(chatApi.messages).mockResolvedValue(history);

    render(<ChatView />);

    expect(await screen.findByText("Cześć")).toBeInTheDocument();
    expect(screen.getByText("W czym mogę pomóc?")).toBeInTheDocument();
    expect(chatApi.messages).toHaveBeenCalledWith(5);
  });

  it("sends a message optimistically and appends the assistant reply", async () => {
    vi.mocked(chatApi.sessions).mockResolvedValue([]);
    vi.mocked(chatApi.send).mockResolvedValue({ session_id: 9, reply: "Dodałam klientkę." });
    const user = userEvent.setup();
    render(<ChatView />);
    await screen.findByText(/dodaj klientkę Anna Nowak/);

    const input = screen.getByPlaceholderText("Napisz do asystentki…");
    await user.type(input, "dodaj klientkę Anna Nowak");
    await user.click(screen.getByRole("button", { name: "Wyślij" }));

    expect(screen.getByText("dodaj klientkę Anna Nowak")).toBeInTheDocument();
    expect(await screen.findByText("Dodałam klientkę.")).toBeInTheDocument();
    expect(chatApi.send).toHaveBeenCalledWith("dodaj klientkę Anna Nowak", undefined);
  });

  it("shows an error message when sending fails, keeping the optimistic bubble", async () => {
    vi.mocked(chatApi.sessions).mockResolvedValue([]);
    vi.mocked(chatApi.send).mockRejectedValue(new Error("Brak połączenia"));
    const user = userEvent.setup();
    render(<ChatView />);
    await screen.findByText(/dodaj klientkę Anna Nowak/);

    await user.type(screen.getByPlaceholderText("Napisz do asystentki…"), "test");
    await user.click(screen.getByRole("button", { name: "Wyślij" }));

    expect(await screen.findByText("Brak połączenia")).toBeInTheDocument();
    expect(screen.getByText("test")).toBeInTheDocument();
  });

  it("sends the message on Enter key press", async () => {
    vi.mocked(chatApi.sessions).mockResolvedValue([]);
    vi.mocked(chatApi.send).mockResolvedValue({ session_id: 9, reply: "OK" });
    const user = userEvent.setup();
    render(<ChatView />);
    await screen.findByText(/dodaj klientkę Anna Nowak/);

    const input = screen.getByPlaceholderText("Napisz do asystentki…");
    await user.type(input, "jakie mam wizyty jutro?{Enter}");

    await waitFor(() => expect(chatApi.send).toHaveBeenCalledWith("jakie mam wizyty jutro?", undefined));
  });
});

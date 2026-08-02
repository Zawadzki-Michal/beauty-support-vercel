import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const chatWithTools = vi.fn();
vi.mock("@/lib/ollamaClient", () => ({
  chatWithTools: (...args: unknown[]) => chatWithTools(...args),
}));

const makeExecutor = vi.fn<(...args: unknown[]) => ReturnType<typeof vi.fn>>(() => vi.fn());
vi.mock("@/lib/chatTools", () => ({
  TOOLS: [],
  makeExecutor: (...args: unknown[]) => makeExecutor(...args),
}));

const systemPrompt = vi.fn();
vi.mock("@/lib/chatPrompt", () => ({
  systemPrompt: (...args: unknown[]) => systemPrompt(...args),
}));

const appendMessage = vi.fn();
const createSession = vi.fn();
const getRecentMessages = vi.fn();
vi.mock("@/lib/chatStore", () => ({
  appendMessage: (...args: unknown[]) => appendMessage(...args),
  createSession: (...args: unknown[]) => createSession(...args),
  getRecentMessages: (...args: unknown[]) => getRecentMessages(...args),
}));

function post(body: unknown) {
  return POST(new NextRequest("http://localhost/api/chat", { method: "POST", body: JSON.stringify(body) }));
}

beforeEach(() => {
  vi.clearAllMocks();
  systemPrompt.mockResolvedValue("system prompt");
  getRecentMessages.mockResolvedValue([]);
});

describe("POST /api/chat", () => {
  it("rejects an empty text", async () => {
    const res = await post({ text: "   " });
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "text is required" });
  });

  it("creates a new session when session_id is omitted, and persists both turns", async () => {
    createSession.mockResolvedValueOnce({ id: 42 });
    chatWithTools.mockResolvedValueOnce({ content: "  Cześć, jak mogę pomóc?  ", promptTokens: 5, completionTokens: 12 });

    const res = await post({ text: "Hej" });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ session_id: 42, reply: "Cześć, jak mogę pomóc?" });
    expect(createSession).toHaveBeenCalledTimes(1);
    expect(appendMessage).toHaveBeenCalledWith(42, "user", "Hej");
    expect(appendMessage).toHaveBeenCalledWith(42, "assistant", "Cześć, jak mogę pomóc?", 12);
  });

  it("reuses an existing session_id without creating a new one", async () => {
    chatWithTools.mockResolvedValueOnce({ content: "Odpowiedź", promptTokens: 1, completionTokens: 2 });

    const res = await post({ text: "Hej", session_id: 7 });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ session_id: 7, reply: "Odpowiedź" });
    expect(createSession).not.toHaveBeenCalled();
  });

  it("falls back to a generic reply when the model returns empty content", async () => {
    chatWithTools.mockResolvedValueOnce({ content: "   ", promptTokens: 0, completionTokens: 0 });

    const res = await post({ text: "Hej", session_id: 7 });

    await expect(res.json()).resolves.toEqual({
      session_id: 7,
      reply: "Przepraszam, nie udało się uzyskać odpowiedzi — spróbuj inaczej sformułować pytanie.",
    });
  });

  it("falls back to an error reply and still persists both turns when chatWithTools throws", async () => {
    chatWithTools.mockRejectedValueOnce(new Error("Ollama chat failed: 500"));

    const res = await post({ text: "Hej", session_id: 7 });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      session_id: 7,
      reply: "Przepraszam, lokalny model nie odpowiedział — sprawdź połączenie z Ollamą.",
    });
    expect(appendMessage).toHaveBeenCalledWith(7, "user", "Hej");
    expect(appendMessage).toHaveBeenCalledWith(
      7,
      "assistant",
      "Przepraszam, lokalny model nie odpowiedział — sprawdź połączenie z Ollamą.",
      null
    );
  });
});

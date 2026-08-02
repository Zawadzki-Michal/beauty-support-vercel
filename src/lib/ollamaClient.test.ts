import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chatWithTools, type ChatMessage, type Tool } from "./ollamaClient";

function jsonResponse(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => body,
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
  } as Response;
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const tools: Tool[] = [];
const executor = vi.fn(async () => "tool result");

describe("chatWithTools", () => {
  it("returns a not-configured message without calling fetch", async () => {
    const result = await chatWithTools("llama3", [], tools, executor);
    expect(result).toEqual({
      content: "Czat AI nie jest jeszcze skonfigurowany (brak połączenia z Ollamą).",
      promptTokens: 0,
      completionTokens: 0,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns the assistant's content and token counts when no tool calls are made", async () => {
    vi.stubEnv("OLLAMA_BASE_URL", "https://ollama.tunnel");
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ message: { role: "assistant", content: "Cześć!" }, prompt_eval_count: 12, eval_count: 4 })
    );

    const messages: ChatMessage[] = [{ role: "user", content: "hej" }];
    const result = await chatWithTools("llama3", messages, tools, executor);

    expect(result).toEqual({ content: "Cześć!", promptTokens: 12, completionTokens: 4 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://ollama.tunnel/api/chat");
    expect(init.method).toBe("POST");
    expect(init.headers.authorization).toBeUndefined();
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({ model: "llama3", tools, stream: false });
  });

  it("sends a Basic auth header when a tunnel token is configured", async () => {
    vi.stubEnv("OLLAMA_BASE_URL", "https://ollama.tunnel");
    vi.stubEnv("OLLAMA_TUNNEL_TOKEN", "secret-token");
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: { role: "assistant", content: "ok" } }));

    await chatWithTools("llama3", [], tools, executor);

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.authorization).toBe(`Basic ${Buffer.from("secret-token").toString("base64")}`);
  });

  it("executes tool calls and feeds results back, accumulating tokens across iterations", async () => {
    vi.stubEnv("OLLAMA_BASE_URL", "https://ollama.tunnel");
    executor.mockClear();
    executor.mockResolvedValueOnce("42 klientki");

    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          message: {
            role: "assistant",
            content: "",
            tool_calls: [{ function: { name: "list_clients", arguments: { search: "Ala" } } }],
          },
          prompt_eval_count: 10,
          eval_count: 2,
        })
      )
      .mockResolvedValueOnce(
        jsonResponse({ message: { role: "assistant", content: "Masz 42 klientki." }, prompt_eval_count: 15, eval_count: 5 })
      );

    const messages: ChatMessage[] = [{ role: "user", content: "ile mam klientek?" }];
    const result = await chatWithTools("llama3", messages, tools, executor);

    expect(executor).toHaveBeenCalledWith("list_clients", { search: "Ala" });
    expect(result).toEqual({ content: "Masz 42 klientki.", promptTokens: 25, completionTokens: 7 });
    // user message + assistant tool-call message + tool result message + final assistant message
    expect(messages).toHaveLength(4);
    expect(messages[2]).toEqual({ role: "tool", content: "42 klientki" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("stops after MAX_ITERS and returns a Polish fallback message", async () => {
    vi.stubEnv("OLLAMA_BASE_URL", "https://ollama.tunnel");
    executor.mockClear();
    executor.mockResolvedValue("result");
    fetchMock.mockResolvedValue(
      jsonResponse({
        message: { role: "assistant", content: "", tool_calls: [{ function: { name: "noop", arguments: {} } }] },
      })
    );

    const result = await chatWithTools("llama3", [], tools, executor);

    expect(result.content).toBe("Przepraszam, to zajęło zbyt wiele kroków — spróbuj inaczej sformułować pytanie.");
    expect(fetchMock).toHaveBeenCalledTimes(6);
    expect(executor).toHaveBeenCalledTimes(6);
  });

  it("throws when Ollama responds with a non-ok status", async () => {
    vi.stubEnv("OLLAMA_BASE_URL", "https://ollama.tunnel");
    fetchMock.mockResolvedValueOnce(jsonResponse("model not found", { ok: false, status: 404 }));
    await expect(chatWithTools("llama3", [], tools, executor)).rejects.toThrow("Ollama chat failed: 404");
  });
});

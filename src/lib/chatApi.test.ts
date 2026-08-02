import { afterEach, describe, expect, it, vi } from "vitest";
import { chatApi } from "./chatApi";

function mockFetch(body: unknown, status = 200) {
  const fn = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("chatApi.sessions", () => {
  it("calls GET /api/chat/sessions and resolves with the parsed list", async () => {
    const sessions = [{ id: 1, title: "First chat", updated_at: "2026-01-01" }];
    const fetchMock = mockFetch(sessions);
    const result = await chatApi.sessions();
    expect(fetchMock).toHaveBeenCalledWith("/api/chat/sessions");
    expect(result).toEqual(sessions);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(chatApi.sessions()).rejects.toThrow("boom");
  });

  it("throws a default message when the server gives no error field", async () => {
    mockFetch({}, 500);
    await expect(chatApi.sessions()).rejects.toThrow("Request failed (500)");
  });
});

describe("chatApi.createSession", () => {
  it("POSTs an empty JSON body and resolves with the new session id", async () => {
    const fetchMock = mockFetch({ id: 5 }, 201);
    const result = await chatApi.createSession();
    expect(fetchMock).toHaveBeenCalledWith("/api/chat/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    expect(result).toEqual({ id: 5 });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(chatApi.createSession()).rejects.toThrow("boom");
  });
});

describe("chatApi.messages", () => {
  it("calls GET /api/chat/sessions/:sessionId/messages and resolves with the parsed list", async () => {
    const messages = [{ id: 1, role: "user", content: "Hi", created_at: "2026-01-01" }];
    const fetchMock = mockFetch(messages);
    const result = await chatApi.messages(5);
    expect(fetchMock).toHaveBeenCalledWith("/api/chat/sessions/5/messages");
    expect(result).toEqual(messages);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "not found" }, 404);
    await expect(chatApi.messages(5)).rejects.toThrow("not found");
  });
});

describe("chatApi.send", () => {
  it("POSTs text and session_id as JSON and resolves with the reply", async () => {
    const fetchMock = mockFetch({ session_id: 5, reply: "Hello!" });
    const result = await chatApi.send("Hi there", 5);
    expect(fetchMock).toHaveBeenCalledWith("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "Hi there", session_id: 5 }),
    });
    expect(result).toEqual({ session_id: 5, reply: "Hello!" });
  });

  it("sends an undefined session_id when none is given", async () => {
    const fetchMock = mockFetch({ session_id: 9, reply: "Hi!" });
    await chatApi.send("Hi there");
    expect(fetchMock).toHaveBeenCalledWith("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "Hi there", session_id: undefined }),
    });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(chatApi.send("Hi")).rejects.toThrow("boom");
  });
});

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const createSession = vi.fn();
const listSessions = vi.fn();
vi.mock("@/lib/chatStore", () => ({
  createSession: (...args: unknown[]) => createSession(...args),
  listSessions: (...args: unknown[]) => listSessions(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/chat/sessions", () => {
  it("returns the session list", async () => {
    listSessions.mockResolvedValueOnce([{ id: 1, title: "Chat 1", updated_at: "2026-01-01" }]);
    const res = await GET();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([{ id: 1, title: "Chat 1", updated_at: "2026-01-01" }]);
  });
});

describe("POST /api/chat/sessions", () => {
  it("creates a session with the given title and returns 201", async () => {
    createSession.mockResolvedValueOnce({ id: 2 });
    const res = await POST(
      new NextRequest("http://localhost/api/chat/sessions", { method: "POST", body: JSON.stringify({ title: "New chat" }) })
    );
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ id: 2 });
    expect(createSession).toHaveBeenCalledWith("web", "New chat");
  });

  it("defaults the title to null when omitted or the body is malformed", async () => {
    createSession.mockResolvedValueOnce({ id: 3 });
    const res = await POST(new NextRequest("http://localhost/api/chat/sessions", { method: "POST", body: "" }));
    expect(res.status).toBe(201);
    expect(createSession).toHaveBeenCalledWith("web", null);
  });
});

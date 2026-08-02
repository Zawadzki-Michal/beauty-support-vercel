import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const listAllMessages = vi.fn();
vi.mock("@/lib/chatStore", () => ({
  listAllMessages: (...args: unknown[]) => listAllMessages(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/chat/sessions/[id]/messages", () => {
  it("returns all messages for the numeric session id", async () => {
    listAllMessages.mockResolvedValueOnce([{ id: 1, role: "user", content: "Cześć", created_at: "2026-01-01" }]);

    const res = await GET(new Request("http://localhost/api/chat/sessions/7/messages"), { params: Promise.resolve({ id: "7" }) });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([{ id: 1, role: "user", content: "Cześć", created_at: "2026-01-01" }]);
    expect(listAllMessages).toHaveBeenCalledWith(7);
  });
});

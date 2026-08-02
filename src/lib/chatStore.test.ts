import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

import { appendMessage, createSession, getRecentMessages, listAllMessages, listSessions } from "./chatStore";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getRecentMessages", () => {
  it("reverses the newest-first page back into chronological order", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(
        ok([
          { role: "assistant", content: "trzecia" },
          { role: "user", content: "druga" },
          { role: "user", content: "pierwsza" },
        ])
      )
    );

    const messages = await getRecentMessages(1);

    expect(messages).toEqual([
      { role: "user", content: "pierwsza" },
      { role: "user", content: "druga" },
      { role: "assistant", content: "trzecia" },
    ]);
  });

  it("returns an empty array when there is no history", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    expect(await getRecentMessages(1)).toEqual([]);
  });

  it("orders by id descending and limits to MAX_TURNS * 2", async () => {
    const builder = makeQueryBuilder(ok([]));
    supabase.from.mockReturnValueOnce(builder);
    await getRecentMessages(5);
    expect(builder.eq).toHaveBeenCalledWith("session_id", 5);
    expect(builder.order).toHaveBeenCalledWith("id", { ascending: false });
    expect(builder.limit).toHaveBeenCalledWith(20);
  });
});

describe("appendMessage", () => {
  it("inserts the message then bumps the session's updated_at", async () => {
    const messageBuilder = makeQueryBuilder(ok(null));
    const sessionBuilder = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(messageBuilder).mockReturnValueOnce(sessionBuilder);

    await appendMessage(3, "user", "hej", 12);

    expect(supabase.from).toHaveBeenNthCalledWith(1, "chat_message");
    expect(messageBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ session_id: 3, role: "user", content: "hej", tokens: 12, created_at: expect.any(String) })
    );
    expect(supabase.from).toHaveBeenNthCalledWith(2, "chat_session");
    expect(sessionBuilder.update).toHaveBeenCalledWith({ updated_at: expect.any(String) });
    expect(sessionBuilder.eq).toHaveBeenCalledWith("id", 3);
  });

  it("defaults tokens to null when omitted", async () => {
    const messageBuilder = makeQueryBuilder(ok(null));
    const sessionBuilder = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(messageBuilder).mockReturnValueOnce(sessionBuilder);

    await appendMessage(3, "assistant", "odpowiedź");

    expect(messageBuilder.insert).toHaveBeenCalledWith(expect.objectContaining({ tokens: null }));
  });
});

describe("createSession", () => {
  it("defaults channel to 'web' and title to null", async () => {
    const builder = makeQueryBuilder(ok({ id: 7 }));
    supabase.from.mockReturnValueOnce(builder);

    const result = await createSession();

    expect(result).toEqual({ id: 7 });
    expect(builder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ channel: "web", title: null, archived: false })
    );
  });

  it("accepts a custom channel and title", async () => {
    const builder = makeQueryBuilder(ok({ id: 8 }));
    supabase.from.mockReturnValueOnce(builder);
    await createSession("whatsapp", "Rozmowa z Alą");
    expect(builder.insert).toHaveBeenCalledWith(expect.objectContaining({ channel: "whatsapp", title: "Rozmowa z Alą" }));
  });

  it("throws on a db error", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    await expect(createSession()).rejects.toThrow("boom");
  });
});

describe("listSessions", () => {
  it("filters by channel and excludes archived sessions", async () => {
    const builder = makeQueryBuilder(ok([{ id: 1, title: null, updated_at: "2026-01-01" }]));
    supabase.from.mockReturnValueOnce(builder);

    const result = await listSessions("web");

    expect(result).toEqual([{ id: 1, title: null, updated_at: "2026-01-01" }]);
    expect(builder.eq).toHaveBeenNthCalledWith(1, "channel", "web");
    expect(builder.eq).toHaveBeenNthCalledWith(2, "archived", false);
    expect(builder.order).toHaveBeenCalledWith("updated_at", { ascending: false });
  });

  it("throws on a db error", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    await expect(listSessions()).rejects.toThrow("boom");
  });
});

describe("listAllMessages", () => {
  it("orders messages chronologically by id ascending", async () => {
    const builder = makeQueryBuilder(ok([{ id: 1, role: "user", content: "hej", created_at: "2026-01-01" }]));
    supabase.from.mockReturnValueOnce(builder);

    const result = await listAllMessages(1);

    expect(result).toEqual([{ id: 1, role: "user", content: "hej", created_at: "2026-01-01" }]);
    expect(builder.eq).toHaveBeenCalledWith("session_id", 1);
    expect(builder.order).toHaveBeenCalledWith("id", { ascending: true });
  });

  it("throws on a db error", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    await expect(listAllMessages(1)).rejects.toThrow("boom");
  });
});

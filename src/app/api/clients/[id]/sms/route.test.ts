import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";
import { POST } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

const sendSms = vi.fn();
vi.mock("@/lib/phoneBridge", () => ({
  sendSms: (...args: unknown[]) => sendSms(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

function post(id: string, body: unknown) {
  return POST(new NextRequest(`http://localhost/api/clients/${id}/sms`, { method: "POST", body: JSON.stringify(body) }), {
    params: Promise.resolve({ id }),
  });
}

describe("POST /api/clients/[id]/sms", () => {
  it("rejects an empty text", async () => {
    const res = await post("1", { text: "   " });
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "text is required" });
  });

  it("returns 500 with the db error message when the client lookup fails", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await post("1", { text: "Hi" });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });

  it("returns 404 when the client doesn't exist", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    const res = await post("1", { text: "Hi" });
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: "Client not found" });
  });

  it("sends the sms, logs a 'sent' entry, and returns ok:true", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1, phone: "692142295" })));
    const logBuilder = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(logBuilder);
    sendSms.mockResolvedValueOnce({ ok: true, messageId: "msg-1" });

    const res = await post("1", { text: "Cześć" });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, detail: null });
    expect(sendSms).toHaveBeenCalledWith("692142295", "Cześć");
    expect(logBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        client_id: 1,
        direction: "outbound",
        kind: null,
        phone: "692142295",
        body: "Cześć",
        status: "sent",
        gateway_message_id: "msg-1",
        error: null,
      })
    );
  });

  it("logs a 'failed' entry with the detail and returns ok:false when sending fails", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1, phone: "692142295" })));
    const logBuilder = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(logBuilder);
    sendSms.mockResolvedValueOnce({ ok: false, detail: "gateway offline" });

    const res = await post("1", { text: "Cześć" });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: false, detail: "gateway offline" });
    expect(logBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ status: "failed", gateway_message_id: null, error: "gateway offline" })
    );
  });
});

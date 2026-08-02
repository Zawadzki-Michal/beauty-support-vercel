import { NextRequest } from "next/server";
import crypto from "crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";
import { POST } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

const SECRET = "test-webhook-secret";

function sign(rawBody: string, timestamp: string, secret = SECRET): string {
  return crypto.createHmac("sha256", secret).update(rawBody + timestamp).digest("hex");
}

function makeRequest(payload: unknown, { timestamp, signature }: { timestamp?: string; signature?: string } = {}) {
  const rawBody = JSON.stringify(payload);
  const ts = timestamp ?? String(Math.floor(Date.now() / 1000));
  const sig = signature ?? sign(rawBody, ts);
  return new NextRequest("http://localhost/api/sms/webhook", {
    method: "POST",
    body: rawBody,
    headers: { "x-signature": sig, "x-timestamp": ts },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SMS_GATEWAY_WEBHOOK_SECRET", SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/sms/webhook", () => {
  it("returns 503 when the webhook secret isn't configured", async () => {
    vi.stubEnv("SMS_GATEWAY_WEBHOOK_SECRET", "");
    const res = await POST(makeRequest({ event: "sms:received" }));
    expect(res.status).toBe(503);
    await expect(res.json()).resolves.toEqual({ error: "Webhook signing secret not configured" });
  });

  it("returns 401 when signature/timestamp headers are missing", async () => {
    const res = await POST(
      new NextRequest("http://localhost/api/sms/webhook", { method: "POST", body: JSON.stringify({ event: "x" }) })
    );
    expect(res.status).toBe(401);
    await expect(res.json()).resolves.toEqual({ error: "Missing signature headers" });
  });

  it("returns 401 for a non-numeric timestamp", async () => {
    const res = await POST(makeRequest({ event: "sms:received" }, { timestamp: "not-a-number", signature: "whatever" }));
    expect(res.status).toBe(401);
    await expect(res.json()).resolves.toEqual({ error: "Invalid timestamp" });
  });

  it("returns 401 when the timestamp is outside the replay window", async () => {
    const staleTs = String(Math.floor(Date.now() / 1000) - 10 * 60);
    const rawBody = JSON.stringify({ event: "sms:received" });
    const res = await POST(makeRequest({ event: "sms:received" }, { timestamp: staleTs, signature: sign(rawBody, staleTs) }));
    expect(res.status).toBe(401);
    await expect(res.json()).resolves.toEqual({ error: "Timestamp outside replay window" });
  });

  it("returns 401 for an invalid signature", async () => {
    const res = await POST(makeRequest({ event: "sms:received" }, { signature: "0".repeat(64) }));
    expect(res.status).toBe(401);
    await expect(res.json()).resolves.toEqual({ error: "Invalid signature" });
  });

  it("returns 401 for a signature signed with the wrong secret", async () => {
    const ts = String(Math.floor(Date.now() / 1000));
    const rawBody = JSON.stringify({ event: "sms:received" });
    const res = await POST(makeRequest({ event: "sms:received" }, { timestamp: ts, signature: sign(rawBody, ts, "wrong-secret") }));
    expect(res.status).toBe(401);
  });

  it("acknowledges but ignores events other than sms:received", async () => {
    const res = await POST(makeRequest({ event: "sms:delivered" }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, ignored: "sms:delivered" });
  });

  it("returns 400 when sender or message is missing from the payload", async () => {
    const res = await POST(makeRequest({ event: "sms:received", payload: { sender: "692142295" } }));
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "Missing sender/message in payload" });
  });

  it("logs an inbound message and attaches it to a uniquely matched client", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([{ id: 5, phone: "692142295" }])));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1 })));

    const res = await POST(
      makeRequest({
        event: "sms:received",
        payload: { sender: "+48692142295", message: "Cześć", messageId: "msg-1", receivedAt: "2026-01-05T10:00:00.000Z" },
      })
    );

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
    expect(supabase.from).toHaveBeenCalledWith("sms_log");
    const insertCall = (supabase.from.mock.results[1].value as ReturnType<typeof makeQueryBuilder>).insert as ReturnType<typeof vi.fn>;
    expect(insertCall).toHaveBeenCalledWith(
      expect.objectContaining({
        client_id: 5,
        direction: "inbound",
        kind: null,
        phone: "+48692142295",
        body: "Cześć",
        status: "received",
        gateway_message_id: "msg-1",
        created_at: "2026-01-05T10:00:00.000Z",
      })
    );
  });

  it("leaves client_id null when no client matches the sender", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([{ id: 5, phone: "111222333" }])));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1 })));

    const res = await POST(makeRequest({ event: "sms:received", payload: { sender: "692142295", message: "Hi" } }));

    expect(res.status).toBe(200);
    const insertCall = (supabase.from.mock.results[1].value as ReturnType<typeof makeQueryBuilder>).insert as ReturnType<typeof vi.fn>;
    expect(insertCall).toHaveBeenCalledWith(expect.objectContaining({ client_id: null }));
  });

  it("leaves client_id null when the sender matches more than one client", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(ok([{ id: 1, phone: "692142295" }, { id: 2, phone: "692142295" }]))
    );
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1 })));

    const res = await POST(makeRequest({ event: "sms:received", payload: { sender: "692142295", message: "Hi" } }));

    expect(res.status).toBe(200);
    const insertCall = (supabase.from.mock.results[1].value as ReturnType<typeof makeQueryBuilder>).insert as ReturnType<typeof vi.fn>;
    expect(insertCall).toHaveBeenCalledWith(expect.objectContaining({ client_id: null }));
  });

  it("returns 500 with the db error message when the insert fails", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([])));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("insert boom")));

    const res = await POST(makeRequest({ event: "sms:received", payload: { sender: "692142295", message: "Hi" } }));

    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "insert boom" });
  });
});

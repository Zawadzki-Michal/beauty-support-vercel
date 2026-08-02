import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDeviceStatus, normalizePhone, sendSms } from "./phoneBridge";

function jsonResponse(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => body,
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
  } as Response;
}

const CONFIG = {
  SMS_GATEWAY_BASE_URL: "https://gateway.example.tunnel",
  SMS_GATEWAY_USERNAME: "user",
  SMS_GATEWAY_PASSWORD: "pass",
};

function configure() {
  for (const [k, v] of Object.entries(CONFIG)) vi.stubEnv(k, v);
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

describe("normalizePhone", () => {
  it("adds +48 to a bare Polish local number", () => {
    expect(normalizePhone("692142295")).toBe("+48692142295");
  });

  it("adds + to a number already prefixed with the country code", () => {
    expect(normalizePhone("48692142295")).toBe("+48692142295");
  });

  it("leaves an already-E.164 number untouched", () => {
    expect(normalizePhone("+48692142295")).toBe("+48692142295");
  });

  it("strips non-digit formatting before normalizing", () => {
    expect(normalizePhone("692-142 295")).toBe("+48692142295");
  });
});

describe("sendSms", () => {
  it("returns not-configured without calling fetch when env vars are missing", async () => {
    const result = await sendSms("692142295", "hello");
    expect(result).toEqual({ ok: false, detail: "Bramka SMS nie jest jeszcze skonfigurowana." });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the message and returns the gateway message id on success", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(jsonResponse({ id: "msg-1" }));

    const result = await sendSms("692142295", "Cześć!");

    expect(result).toEqual({ ok: true, messageId: "msg-1" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://gateway.example.tunnel/api/3rdparty/v1/messages");
    expect(init.method).toBe("POST");
    expect(init.headers.authorization).toBe(`Basic ${Buffer.from("user:pass").toString("base64")}`);
    expect(init.headers["content-type"]).toBe("application/json");
    const body = JSON.parse(init.body as string);
    expect(body).toEqual({
      textMessage: { text: "Cześć!" },
      phoneNumbers: ["+48692142295"],
      withDeliveryReport: true,
    });
  });

  it("returns null messageId when the gateway response has no id", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(jsonResponse({}));
    const result = await sendSms("692142295", "hi");
    expect(result).toEqual({ ok: true, messageId: null });
  });

  it("returns a failure detail when the network call rejects", async () => {
    configure();
    fetchMock.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    const result = await sendSms("692142295", "hi");
    expect(result).toEqual({ ok: false, detail: "Nie udało się połączyć z bramką SMS: ECONNREFUSED" });
  });

  it("returns a failure detail when the gateway responds with a non-ok status", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(jsonResponse("device offline", { ok: false, status: 503 }));
    const result = await sendSms("692142295", "hi");
    expect(result).toEqual({ ok: false, detail: "Bramka SMS zwróciła błąd (503): device offline" });
  });
});

describe("getDeviceStatus", () => {
  it("reports not configured without calling fetch", async () => {
    const status = await getDeviceStatus();
    expect(status).toEqual({ configured: false, online: false, lastSeen: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports offline when the network call rejects", async () => {
    configure();
    fetchMock.mockRejectedValueOnce(new Error("timeout"));
    const status = await getDeviceStatus();
    expect(status).toEqual({ configured: true, online: false, lastSeen: null });
  });

  it("reports offline when the gateway responds with a non-ok status", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(jsonResponse([], { ok: false, status: 500 }));
    const status = await getDeviceStatus();
    expect(status).toEqual({ configured: true, online: false, lastSeen: null });
  });

  it("reports offline when there are no devices", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(jsonResponse([]));
    const status = await getDeviceStatus();
    expect(status).toEqual({ configured: true, online: false, lastSeen: null });
  });

  it("reports offline when the device has never checked in", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(jsonResponse([{ id: "d1" }]));
    const status = await getDeviceStatus();
    expect(status).toEqual({ configured: true, online: false, lastSeen: null });
  });

  it("reports online when lastSeen is within the 15-minute threshold", async () => {
    configure();
    const lastSeen = new Date(Date.now() - 5 * 60 * 1000);
    fetchMock.mockResolvedValueOnce(jsonResponse([{ lastSeen: lastSeen.toISOString() }]));
    const status = await getDeviceStatus();
    expect(status.configured).toBe(true);
    expect(status.online).toBe(true);
    expect(status.lastSeen).toBe(lastSeen.toISOString());
  });

  it("reports offline but returns lastSeen when it is older than the threshold", async () => {
    configure();
    const lastSeen = new Date(Date.now() - 20 * 60 * 1000);
    fetchMock.mockResolvedValueOnce(jsonResponse([{ lastSeen: lastSeen.toISOString() }]));
    const status = await getDeviceStatus();
    expect(status.configured).toBe(true);
    expect(status.online).toBe(false);
    expect(status.lastSeen).toBe(lastSeen.toISOString());
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { smsApi } from "./smsApi";

function mockFetch(body: unknown, status = 200) {
  const fn = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("smsApi.clientLog", () => {
  it("calls GET /api/clients/:clientId/sms-log and resolves with the parsed list", async () => {
    const entries = [
      { id: 1, direction: "outbound", kind: "booking", status: "sent", body: "Hi", error: null, created_at: "2026-01-01" },
    ];
    const fetchMock = mockFetch(entries);
    const result = await smsApi.clientLog(9);
    expect(fetchMock).toHaveBeenCalledWith("/api/clients/9/sms-log");
    expect(result).toEqual(entries);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(smsApi.clientLog(9)).rejects.toThrow("boom");
  });

  it("throws a default message when the server gives no error field", async () => {
    mockFetch({}, 500);
    await expect(smsApi.clientLog(9)).rejects.toThrow("Request failed (500)");
  });
});

describe("smsApi.sendToClient", () => {
  it("POSTs the text as JSON and resolves with ok/detail", async () => {
    const fetchMock = mockFetch({ ok: true, detail: null });
    const result = await smsApi.sendToClient(9, "Hello there");
    expect(fetchMock).toHaveBeenCalledWith("/api/clients/9/sms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "Hello there" }),
    });
    expect(result).toEqual({ ok: true, detail: null });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "gateway offline" }, 502);
    await expect(smsApi.sendToClient(9, "Hi")).rejects.toThrow("gateway offline");
  });
});

describe("smsApi.sendForAppointment", () => {
  it("POSTs the kind as JSON and resolves with ok/detail", async () => {
    const fetchMock = mockFetch({ ok: true, detail: null });
    const result = await smsApi.sendForAppointment(7, "confirmation");
    expect(fetchMock).toHaveBeenCalledWith("/api/appointments/7/sms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "confirmation" }),
    });
    expect(result).toEqual({ ok: true, detail: null });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "no phone" }, 400);
    await expect(smsApi.sendForAppointment(7, "booking")).rejects.toThrow("no phone");
  });
});

describe("smsApi.tomorrowCandidates", () => {
  it("calls GET /api/appointments/tomorrow-reminders-candidates and resolves with the parsed list", async () => {
    const candidates = [
      { appointment_id: 1, client_id: 2, client_name: "Ala", treatment_name: "Cut", scheduled_at: "2026-01-02T10:00" },
    ];
    const fetchMock = mockFetch(candidates);
    const result = await smsApi.tomorrowCandidates();
    expect(fetchMock).toHaveBeenCalledWith("/api/appointments/tomorrow-reminders-candidates");
    expect(result).toEqual(candidates);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(smsApi.tomorrowCandidates()).rejects.toThrow("boom");
  });
});

describe("smsApi.sendTomorrowReminders", () => {
  it("POSTs an empty body when no appointment ids are given", async () => {
    const fetchMock = mockFetch({ sent: 0, failed: 0, skipped_already_sent: 0, total: 0 });
    const result = await smsApi.sendTomorrowReminders();
    expect(fetchMock).toHaveBeenCalledWith("/api/appointments/send-tomorrow-reminders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(result).toEqual({ sent: 0, failed: 0, skipped_already_sent: 0, total: 0 });
  });

  it("POSTs appointment_ids when ids are given", async () => {
    const fetchMock = mockFetch({ sent: 2, failed: 0, skipped_already_sent: 0, total: 2 });
    await smsApi.sendTomorrowReminders([1, 2]);
    expect(fetchMock).toHaveBeenCalledWith("/api/appointments/send-tomorrow-reminders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ appointment_ids: [1, 2] }),
    });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(smsApi.sendTomorrowReminders()).rejects.toThrow("boom");
  });
});

describe("smsApi.templates", () => {
  it("calls GET /api/sms-templates and resolves with the parsed list", async () => {
    const templates = [{ kind: "booking", body: "Hi {{name}}", is_default: true }];
    const fetchMock = mockFetch(templates);
    const result = await smsApi.templates();
    expect(fetchMock).toHaveBeenCalledWith("/api/sms-templates");
    expect(result).toEqual(templates);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(smsApi.templates()).rejects.toThrow("boom");
  });
});

describe("smsApi.updateTemplate", () => {
  it("PUTs the body as JSON and resolves with the updated template", async () => {
    const fetchMock = mockFetch({ kind: "confirmation", body: "See you soon", is_default: false });
    const result = await smsApi.updateTemplate("confirmation", "See you soon");
    expect(fetchMock).toHaveBeenCalledWith("/api/sms-templates/confirmation", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body: "See you soon" }),
    });
    expect(result).toEqual({ kind: "confirmation", body: "See you soon", is_default: false });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "invalid body" }, 400);
    await expect(smsApi.updateTemplate("booking", "")).rejects.toThrow("invalid body");
  });
});

describe("smsApi.gatewayStatus", () => {
  it("calls GET /api/sms-gateway/status and resolves with the parsed status", async () => {
    const status = { configured: true, online: true, lastSeen: "2026-01-01T00:00:00.000Z" };
    const fetchMock = mockFetch(status);
    const result = await smsApi.gatewayStatus();
    expect(fetchMock).toHaveBeenCalledWith("/api/sms-gateway/status");
    expect(result).toEqual(status);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(smsApi.gatewayStatus()).rejects.toThrow("boom");
  });
});

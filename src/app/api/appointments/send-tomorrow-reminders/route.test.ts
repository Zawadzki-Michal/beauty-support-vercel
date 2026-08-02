import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const tomorrowReminderRows = vi.fn();
const sendSmsForAppointment = vi.fn();
vi.mock("@/lib/smsSending", () => ({
  tomorrowReminderRows: () => tomorrowReminderRows(),
  sendSmsForAppointment: (...args: unknown[]) => sendSmsForAppointment(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

function makeRow(overrides: Partial<{ id: number; reminder_sent_at: string | null }> = {}) {
  return {
    id: 1,
    scheduled_at: "2026-01-05T10:00:00Z",
    reminder_sent_at: null,
    client: { id: 2, name: "Ala", phone: "692142295" },
    treatment_type: { name: "Manicure" },
    ...overrides,
  };
}

function post(body: unknown) {
  return POST(new NextRequest("http://localhost/api/appointments/send-tomorrow-reminders", { method: "POST", body: JSON.stringify(body) }));
}

describe("POST /api/appointments/send-tomorrow-reminders", () => {
  it("sends to every eligible appointment when no appointment_ids are given", async () => {
    tomorrowReminderRows.mockResolvedValueOnce([makeRow({ id: 1 }), makeRow({ id: 2 })]);
    sendSmsForAppointment.mockResolvedValue({ ok: true, messageId: "m1" });

    const res = await post({});

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ sent: 2, failed: 0, skipped_already_sent: 0, total: 2 });
    expect(sendSmsForAppointment).toHaveBeenCalledTimes(2);
  });

  it("filters to only the selected appointment_ids", async () => {
    tomorrowReminderRows.mockResolvedValueOnce([makeRow({ id: 1 }), makeRow({ id: 2 }), makeRow({ id: 3 })]);
    sendSmsForAppointment.mockResolvedValue({ ok: true, messageId: "m1" });

    const res = await post({ appointment_ids: [1, 3] });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ sent: 2, failed: 0, skipped_already_sent: 0, total: 2 });
    expect(sendSmsForAppointment).toHaveBeenCalledTimes(2);
  });

  it("counts failures and skips appointments that already have a reminder sent", async () => {
    tomorrowReminderRows.mockResolvedValueOnce([
      makeRow({ id: 1 }),
      makeRow({ id: 2, reminder_sent_at: "2026-01-04T10:00:00Z" }),
      makeRow({ id: 3 }),
    ]);
    sendSmsForAppointment.mockResolvedValueOnce({ ok: false, detail: "offline" }).mockResolvedValueOnce({ ok: true, messageId: "m1" });

    const res = await post({});

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ sent: 1, failed: 1, skipped_already_sent: 1, total: 3 });
    expect(sendSmsForAppointment).toHaveBeenCalledTimes(2);
  });

  it("treats a malformed body as empty and still sends to all eligible appointments", async () => {
    tomorrowReminderRows.mockResolvedValueOnce([makeRow({ id: 1 })]);
    sendSmsForAppointment.mockResolvedValueOnce({ ok: true, messageId: "m1" });

    const res = await POST(new NextRequest("http://localhost/api/appointments/send-tomorrow-reminders", { method: "POST", body: "" }));

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ sent: 1, failed: 0, skipped_already_sent: 0, total: 1 });
  });
});

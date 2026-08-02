import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const tomorrowReminderRows = vi.fn();
const sendSmsForAppointment = vi.fn();
vi.mock("@/lib/smsSending", () => ({
  tomorrowReminderRows: () => tomorrowReminderRows(),
  sendSmsForAppointment: (...args: unknown[]) => sendSmsForAppointment(...args),
}));

const CRON_SECRET = "test-cron-secret";

function get(authorization?: string) {
  return GET(
    new NextRequest("http://localhost/api/cron/sms-reminders", {
      headers: authorization ? { authorization } : undefined,
    })
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("CRON_SECRET", CRON_SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/cron/sms-reminders", () => {
  it("returns 401 when CRON_SECRET isn't configured", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const res = await get(`Bearer ${CRON_SECRET}`);
    expect(res.status).toBe(401);
    await expect(res.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("returns 401 when the Authorization header is missing", async () => {
    const res = await get();
    expect(res.status).toBe(401);
  });

  it("returns 401 when the Authorization header doesn't match", async () => {
    const res = await get("Bearer wrong-secret");
    expect(res.status).toBe(401);
  });

  it("sends reminders when authorized, counting sent/failed/skipped", async () => {
    tomorrowReminderRows.mockResolvedValueOnce([
      { id: 1, scheduled_at: "x", reminder_sent_at: null, client: { id: 1, name: "Ala", phone: "1" }, treatment_type: { name: "Manicure" } },
      {
        id: 2,
        scheduled_at: "x",
        reminder_sent_at: "already",
        client: { id: 2, name: "Basia", phone: "2" },
        treatment_type: { name: "Pedicure" },
      },
    ]);
    sendSmsForAppointment.mockResolvedValueOnce({ ok: true, messageId: "m1" });

    const res = await get(`Bearer ${CRON_SECRET}`);

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ sent: 1, failed: 0, skipped_already_sent: 1, total: 2 });
    expect(sendSmsForAppointment).toHaveBeenCalledTimes(1);
  });
});

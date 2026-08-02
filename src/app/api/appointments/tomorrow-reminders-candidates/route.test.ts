import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const tomorrowReminderRows = vi.fn();
vi.mock("@/lib/smsSending", () => ({
  tomorrowReminderRows: () => tomorrowReminderRows(),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/appointments/tomorrow-reminders-candidates", () => {
  it("returns an empty list when there are no rows", async () => {
    tomorrowReminderRows.mockResolvedValueOnce([]);
    const res = await GET();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([]);
  });

  it("excludes rows that already have a reminder sent, and maps the rest", async () => {
    tomorrowReminderRows.mockResolvedValueOnce([
      {
        id: 1,
        scheduled_at: "2026-01-05T10:00:00Z",
        reminder_sent_at: null,
        client: { id: 2, name: "Ala", phone: "692142295" },
        treatment_type: { name: "Manicure" },
      },
      {
        id: 3,
        scheduled_at: "2026-01-05T12:00:00Z",
        reminder_sent_at: "2026-01-04T10:00:00Z",
        client: { id: 4, name: "Basia", phone: "692142296" },
        treatment_type: { name: "Pedicure" },
      },
    ]);

    const res = await GET();

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([
      {
        appointment_id: 1,
        client_id: 2,
        client_name: "Ala",
        treatment_name: "Manicure",
        scheduled_at: "2026-01-05T10:00:00Z",
      },
    ]);
  });
});

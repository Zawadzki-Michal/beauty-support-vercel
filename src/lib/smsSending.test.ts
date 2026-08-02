import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

const sendSmsMock = vi.fn();
vi.mock("@/lib/phoneBridge", () => ({ sendSms: (...args: unknown[]) => sendSmsMock(...args) }));

const getBodyMock = vi.fn();
const renderMock = vi.fn();
vi.mock("@/lib/smsTemplates", () => ({
  getBody: (...args: unknown[]) => getBodyMock(...args),
  render: (...args: unknown[]) => renderMock(...args),
}));

import { sendSmsForAppointment, tomorrowReminderRows } from "./smsSending";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("tomorrowReminderRows", () => {
  it("normalizes to-one embeds that Supabase reports as arrays", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(
        ok([
          {
            id: 1,
            scheduled_at: "2026-01-16T10:00:00Z",
            reminder_sent_at: null,
            client: [{ id: 5, name: "Ala", phone: "692142295" }],
            treatment_type: [{ name: "Manicure" }],
          },
        ])
      )
    );

    const rows = await tomorrowReminderRows();

    expect(rows).toEqual([
      {
        id: 1,
        scheduled_at: "2026-01-16T10:00:00Z",
        reminder_sent_at: null,
        client: { id: 5, name: "Ala", phone: "692142295" },
        treatment_type: { name: "Manicure" },
      },
    ]);
  });

  it("passes through embeds that are already plain objects", async () => {
    const row = {
      id: 2,
      scheduled_at: "2026-01-16T11:00:00Z",
      reminder_sent_at: null,
      client: { id: 6, name: "Basia", phone: "692142296" },
      treatment_type: { name: "Pedicure" },
    };
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([row])));
    const rows = await tomorrowReminderRows();
    expect(rows).toEqual([row]);
  });

  it("returns an empty array when data is null", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    const rows = await tomorrowReminderRows();
    expect(rows).toEqual([]);
  });

  it("throws on a db error", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    await expect(tomorrowReminderRows()).rejects.toThrow("boom");
  });
});

describe("sendSmsForAppointment", () => {
  const appt = { id: 10, scheduled_at: "2026-01-16T10:00:00Z" };
  const client = { id: 5, phone: "692142295" };
  const treatment = { name: "Manicure" };

  it("logs a sent SMS and stamps booking_sms_sent_at on success", async () => {
    getBodyMock.mockResolvedValue("template body");
    renderMock.mockReturnValue("rendered text");
    sendSmsMock.mockResolvedValue({ ok: true, messageId: "gw-1" });

    const smsLogBuilder = makeQueryBuilder(ok(null));
    const apptBuilder = makeQueryBuilder(ok(null));
    supabase.from.mockImplementation((table: string) => {
      if (table === "sms_log") return smsLogBuilder;
      if (table === "appointment") return apptBuilder;
      throw new Error(`unexpected table ${table}`);
    });

    const result = await sendSmsForAppointment(appt, client, treatment, "booking");

    expect(result).toEqual({ ok: true, messageId: "gw-1" });
    expect(getBodyMock).toHaveBeenCalledWith("booking");
    expect(renderMock).toHaveBeenCalledWith("booking", "template body", treatment, new Date(appt.scheduled_at));
    expect(sendSmsMock).toHaveBeenCalledWith(client.phone, "rendered text");

    expect(smsLogBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        appointment_id: appt.id,
        client_id: client.id,
        direction: "outbound",
        kind: "booking",
        phone: client.phone,
        body: "rendered text",
        status: "sent",
        gateway_message_id: "gw-1",
        error: null,
      })
    );

    expect(apptBuilder.update).toHaveBeenCalledWith({ booking_sms_sent_at: expect.any(String) });
    expect(apptBuilder.eq).toHaveBeenCalledWith("id", appt.id);
  });

  it("stamps reminder_sent_at for a confirmation reminder", async () => {
    getBodyMock.mockResolvedValue("template body");
    renderMock.mockReturnValue("rendered text");
    sendSmsMock.mockResolvedValue({ ok: true, messageId: "gw-2" });

    const smsLogBuilder = makeQueryBuilder(ok(null));
    const apptBuilder = makeQueryBuilder(ok(null));
    supabase.from.mockImplementation((table: string) => {
      if (table === "sms_log") return smsLogBuilder;
      if (table === "appointment") return apptBuilder;
      throw new Error(`unexpected table ${table}`);
    });

    await sendSmsForAppointment(appt, client, treatment, "confirmation");

    expect(apptBuilder.update).toHaveBeenCalledWith({ reminder_sent_at: expect.any(String) });
  });

  it("logs a failed SMS and does not stamp the appointment", async () => {
    getBodyMock.mockResolvedValue("template body");
    renderMock.mockReturnValue("rendered text");
    sendSmsMock.mockResolvedValue({ ok: false, detail: "phone offline" });

    const smsLogBuilder = makeQueryBuilder(ok(null));
    const apptBuilder = makeQueryBuilder(ok(null));
    supabase.from.mockImplementation((table: string) => {
      if (table === "sms_log") return smsLogBuilder;
      if (table === "appointment") return apptBuilder;
      throw new Error(`unexpected table ${table}`);
    });

    const result = await sendSmsForAppointment(appt, client, treatment, "booking");

    expect(result).toEqual({ ok: false, detail: "phone offline" });
    expect(smsLogBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ status: "failed", gateway_message_id: null, error: "phone offline" })
    );
    expect(apptBuilder.update).not.toHaveBeenCalled();
  });
});

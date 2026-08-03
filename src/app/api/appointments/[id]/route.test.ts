import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";
import { PATCH, DELETE } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

const syncAppointmentCalendarEvent = vi.fn();
const deleteEvent = vi.fn();
vi.mock("@/lib/googleCalendar", () => ({
  syncAppointmentCalendarEvent: (...args: unknown[]) => syncAppointmentCalendarEvent(...args),
  deleteEvent: (...args: unknown[]) => deleteEvent(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

const row = {
  id: 5,
  client_id: 2,
  treatment_type_id: 3,
  scheduled_at: "2026-01-05T09:00:00.000Z",
  status: "scheduled",
  price_charged_pln: 150,
  note: null,
  booking_sms_sent_at: null,
  reminder_sent_at: null,
  calendar_event_id: "evt-1",
  client: { name: "Ala" },
  treatment_type: { name: "Manicure", duration_minutes: 60 },
};

describe("PATCH /api/appointments/[id]", () => {
  it("updates fields, syncs the calendar event (unchanged id), and returns the DTO", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(row)));
    syncAppointmentCalendarEvent.mockResolvedValueOnce("evt-1");

    const res = await PATCH(
      new NextRequest("http://localhost/api/appointments/5", {
        method: "PATCH",
        body: JSON.stringify({ note: "updated" }),
      }),
      { params: Promise.resolve({ id: "5" }) }
    );

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({ id: 5, note: null });
    expect(syncAppointmentCalendarEvent).toHaveBeenCalledTimes(1);
    // eventId unchanged from "evt-1" -> no follow-up update call.
    expect(supabase.from).toHaveBeenCalledTimes(1);
  });

  it("passes paid_via_voucher_id through to the update and the returned DTO", async () => {
    const builder = makeQueryBuilder(ok({ ...row, status: "completed", price_charged_pln: 100, paid_via_voucher_id: 7 }));
    supabase.from.mockReturnValueOnce(builder);
    syncAppointmentCalendarEvent.mockResolvedValueOnce("evt-1");

    const res = await PATCH(
      new NextRequest("http://localhost/api/appointments/5", {
        method: "PATCH",
        body: JSON.stringify({ status: "completed", price_charged_pln: 100, paid_via_voucher_id: 7 }),
      }),
      { params: Promise.resolve({ id: "5" }) }
    );

    expect(builder.update).toHaveBeenCalledWith(
      expect.objectContaining({ status: "completed", price_charged_pln: 100, paid_via_voucher_id: 7 })
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({ paid_via_voucher_id: 7 });
  });

  it("looks up confirmed_at first when status is set to confirmed", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ confirmed_at: null })));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(row)));
    syncAppointmentCalendarEvent.mockResolvedValueOnce("evt-1");

    const res = await PATCH(
      new NextRequest("http://localhost/api/appointments/5", {
        method: "PATCH",
        body: JSON.stringify({ status: "confirmed" }),
      }),
      { params: Promise.resolve({ id: "5" }) }
    );

    expect(res.status).toBe(200);
    expect(supabase.from).toHaveBeenCalledTimes(2);
  });

  it("returns 404 when the appointment does not exist", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    const res = await PATCH(
      new NextRequest("http://localhost/api/appointments/999", {
        method: "PATCH",
        body: JSON.stringify({ note: "x" }),
      }),
      { params: Promise.resolve({ id: "999" }) }
    );
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: "Appointment not found" });
  });

  it("returns 500 with the db error message on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await PATCH(
      new NextRequest("http://localhost/api/appointments/5", {
        method: "PATCH",
        body: JSON.stringify({ note: "x" }),
      }),
      { params: Promise.resolve({ id: "5" }) }
    );
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

describe("DELETE /api/appointments/[id]", () => {
  it("deletes the appointment and removes the linked calendar event", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ calendar_event_id: "evt-1" })));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));

    const res = await DELETE(new NextRequest("http://localhost/api/appointments/5", { method: "DELETE" }), {
      params: Promise.resolve({ id: "5" }),
    });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
    expect(deleteEvent).toHaveBeenCalledWith("evt-1");
  });

  it("skips calendar deletion when there is no linked event", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ calendar_event_id: null })));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));

    const res = await DELETE(new NextRequest("http://localhost/api/appointments/5", { method: "DELETE" }), {
      params: Promise.resolve({ id: "5" }),
    });

    expect(res.status).toBe(200);
    expect(deleteEvent).not.toHaveBeenCalled();
  });

  it("returns 500 with the db error message on delete failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ calendar_event_id: null })));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));

    const res = await DELETE(new NextRequest("http://localhost/api/appointments/5", { method: "DELETE" }), {
      params: Promise.resolve({ id: "5" }),
    });

    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

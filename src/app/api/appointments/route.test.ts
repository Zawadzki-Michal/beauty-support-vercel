import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";
import { GET, POST } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

const syncAppointmentCalendarEvent = vi.fn();
vi.mock("@/lib/googleCalendar", () => ({
  syncAppointmentCalendarEvent: (...args: unknown[]) => syncAppointmentCalendarEvent(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

const row = {
  id: 1,
  client_id: 2,
  treatment_type_id: 3,
  scheduled_at: "2026-01-05T09:00:00.000Z",
  status: "scheduled",
  price_charged_pln: 150,
  note: null,
  booking_sms_sent_at: null,
  reminder_sent_at: null,
  calendar_event_id: null,
  client: { name: "Ala" },
  treatment_type: { name: "Manicure", duration_minutes: 60 },
};

describe("GET /api/appointments", () => {
  it("requires start and end", async () => {
    const res = await GET(new NextRequest("http://localhost/api/appointments"));
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "start and end (YYYY-MM-DD) are required" });
  });

  it("returns mapped appointment DTOs", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([row])));
    const res = await GET(
      new NextRequest("http://localhost/api/appointments?start=2026-01-01&end=2026-01-31")
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([
      {
        id: 1,
        client_id: 2,
        client_name: "Ala",
        treatment_type_id: 3,
        treatment_name: "Manicure",
        scheduled_at: "2026-01-05T09:00:00.000Z",
        status: "scheduled",
        price_charged_pln: 150,
        note: null,
        booking_sms_sent_at: null,
        reminder_sent_at: null,
      },
    ]);
  });

  it("returns 500 with the db error message on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await GET(
      new NextRequest("http://localhost/api/appointments?start=2026-01-01&end=2026-01-31")
    );
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

describe("POST /api/appointments", () => {
  it("rejects a body missing required fields", async () => {
    const res = await POST(
      new NextRequest("http://localhost/api/appointments", { method: "POST", body: JSON.stringify({}) })
    );
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "client_id is required" });
  });

  it("creates an appointment, syncs the calendar event, and returns 201", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(row)));
    syncAppointmentCalendarEvent.mockResolvedValueOnce("evt-1");
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));

    const res = await POST(
      new NextRequest("http://localhost/api/appointments", {
        method: "POST",
        body: JSON.stringify({
          client_id: 2,
          treatment_type_id: 3,
          scheduled_at: "2026-01-05T10:00:00",
        }),
      })
    );

    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toMatchObject({ id: 1, client_name: "Ala", treatment_name: "Manicure" });
    expect(syncAppointmentCalendarEvent).toHaveBeenCalledTimes(1);
    // calendar_event_id changed from null -> "evt-1", so a follow-up update is issued.
    expect(supabase.from).toHaveBeenCalledTimes(2);
  });

  it("skips calendar sync when client or treatment_type is missing from the insert result", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ ...row, client: null })));

    const res = await POST(
      new NextRequest("http://localhost/api/appointments", {
        method: "POST",
        body: JSON.stringify({
          client_id: 2,
          treatment_type_id: 3,
          scheduled_at: "2026-01-05T10:00:00",
        }),
      })
    );

    expect(res.status).toBe(201);
    expect(syncAppointmentCalendarEvent).not.toHaveBeenCalled();
  });

  it("returns 500 with the db error message on insert failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("insert failed")));
    const res = await POST(
      new NextRequest("http://localhost/api/appointments", {
        method: "POST",
        body: JSON.stringify({
          client_id: 2,
          treatment_type_id: 3,
          scheduled_at: "2026-01-05T10:00:00",
        }),
      })
    );
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "insert failed" });
  });
});

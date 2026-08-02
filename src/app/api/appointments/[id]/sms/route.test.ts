import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";
import { POST } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

const sendSmsForAppointment = vi.fn();
vi.mock("@/lib/smsSending", () => ({
  sendSmsForAppointment: (...args: unknown[]) => sendSmsForAppointment(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

function post(id: string, body: unknown) {
  return POST(
    new NextRequest(`http://localhost/api/appointments/${id}/sms`, { method: "POST", body: JSON.stringify(body) }),
    { params: Promise.resolve({ id }) }
  );
}

describe("POST /api/appointments/[id]/sms", () => {
  it("rejects an unknown kind", async () => {
    const res = await post("1", { kind: "reminder" });
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "kind must be 'booking' or 'confirmation'" });
  });

  it("rejects a missing kind", async () => {
    const res = await post("1", {});
    expect(res.status).toBe(400);
  });

  it("returns 500 with the db error message when the lookup fails", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await post("1", { kind: "booking" });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });

  it("returns 404 when the appointment doesn't exist", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    const res = await post("1", { kind: "booking" });
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: "Appointment not found" });
  });

  it("returns 500 when the appointment is missing its client or treatment", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(ok({ id: 1, scheduled_at: "2026-01-05T10:00:00Z", client: null, treatment_type: { name: "Manicure" } }))
    );
    const res = await post("1", { kind: "booking" });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "Appointment is missing its client or treatment type" });
  });

  it("sends the sms and returns ok:true, unwrapping array-embedded client/treatment", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(
        ok({
          id: 1,
          scheduled_at: "2026-01-05T10:00:00Z",
          client: [{ id: 2, phone: "692142295" }],
          treatment_type: [{ name: "Manicure" }],
        })
      )
    );
    sendSmsForAppointment.mockResolvedValueOnce({ ok: true, messageId: "msg-1" });

    const res = await post("1", { kind: "booking" });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, detail: null });
    expect(sendSmsForAppointment).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1 }),
      { id: 2, phone: "692142295" },
      { name: "Manicure" },
      "booking"
    );
  });

  it("returns ok:false with the failure detail when sending fails", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(
        ok({ id: 1, scheduled_at: "2026-01-05T10:00:00Z", client: { id: 2, phone: "692142295" }, treatment_type: { name: "Manicure" } })
      )
    );
    sendSmsForAppointment.mockResolvedValueOnce({ ok: false, detail: "gateway offline" });

    const res = await post("1", { kind: "confirmation" });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: false, detail: "gateway offline" });
  });
});

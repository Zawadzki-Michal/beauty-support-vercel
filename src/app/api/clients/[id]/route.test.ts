import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";
import { GET, PATCH, DELETE } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/clients/[id]", () => {
  it("returns the client with mapped appointment history", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1, name: "Ala" })));
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(
        ok([
          {
            id: 10,
            scheduled_at: "2026-01-01T09:00:00.000Z",
            status: "completed",
            price_charged_pln: 100,
            treatment_type: { name: "Manicure" },
          },
        ])
      )
    );

    const res = await GET(new NextRequest("http://localhost/api/clients/1"), {
      params: Promise.resolve({ id: "1" }),
    });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      id: 1,
      name: "Ala",
      appointments: [
        {
          id: 10,
          scheduled_at: "2026-01-01T09:00:00.000Z",
          status: "completed",
          price_charged_pln: 100,
          treatment_name: "Manicure",
        },
      ],
    });
  });

  it("includes paid_via_voucher_id on appointment history rows", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1, name: "Ala" })));
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(
        ok([
          {
            id: 10,
            scheduled_at: "2026-01-01T09:00:00.000Z",
            status: "completed",
            price_charged_pln: 100,
            paid_via_voucher_id: 7,
            treatment_type: { name: "Manicure" },
          },
        ])
      )
    );

    const res = await GET(new NextRequest("http://localhost/api/clients/1"), {
      params: Promise.resolve({ id: "1" }),
    });

    await expect(res.json()).resolves.toMatchObject({ appointments: [{ paid_via_voucher_id: 7 }] });
  });

  it("returns 404 when the client does not exist", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    const res = await GET(new NextRequest("http://localhost/api/clients/999"), {
      params: Promise.resolve({ id: "999" }),
    });
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: "Client not found" });
  });

  it("returns 500 when the client lookup fails", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await GET(new NextRequest("http://localhost/api/clients/1"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });

  it("returns 500 when the appointments lookup fails", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1, name: "Ala" })));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("appt boom")));
    const res = await GET(new NextRequest("http://localhost/api/clients/1"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "appt boom" });
  });
});

describe("PATCH /api/clients/[id]", () => {
  it("updates the client and returns the new row", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1, name: "Nowa" })));
    const res = await PATCH(
      new NextRequest("http://localhost/api/clients/1", { method: "PATCH", body: JSON.stringify({ name: "Nowa" }) }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ id: 1, name: "Nowa" });
  });

  it("returns 404 when the client does not exist", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    const res = await PATCH(
      new NextRequest("http://localhost/api/clients/999", { method: "PATCH", body: JSON.stringify({ name: "x" }) }),
      { params: Promise.resolve({ id: "999" }) }
    );
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: "Client not found" });
  });

  it("returns 500 with the db error message on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await PATCH(
      new NextRequest("http://localhost/api/clients/1", { method: "PATCH", body: JSON.stringify({ name: "x" }) }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

describe("DELETE /api/clients/[id]", () => {
  it("deletes a client with no appointments", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    const res = await DELETE(new NextRequest("http://localhost/api/clients/1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
  });

  it("refuses to delete a client with existing appointments", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder({ data: null, error: null, count: 2 } as never));
    const res = await DELETE(new NextRequest("http://localhost/api/clients/1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toEqual({
      error: "Ta klientka ma zapisane wizyty — nie można jej usunąć, dopóki istnieją.",
    });
  });

  it("returns 500 with the db error message on delete failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await DELETE(new NextRequest("http://localhost/api/clients/1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

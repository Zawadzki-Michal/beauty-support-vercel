import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";
import { PATCH, DELETE } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/treatment-types/[id]", () => {
  it("updates the treatment type", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1, name: "Nowa nazwa" })));
    const res = await PATCH(
      new NextRequest("http://localhost/api/treatment-types/1", {
        method: "PATCH",
        body: JSON.stringify({ name: "Nowa nazwa" }),
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ id: 1, name: "Nowa nazwa" });
  });

  it("returns 404 when the treatment type does not exist", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    const res = await PATCH(
      new NextRequest("http://localhost/api/treatment-types/999", {
        method: "PATCH",
        body: JSON.stringify({ name: "x" }),
      }),
      { params: Promise.resolve({ id: "999" }) }
    );
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: "Treatment type not found" });
  });

  it("returns 500 with the db error message on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await PATCH(
      new NextRequest("http://localhost/api/treatment-types/1", {
        method: "PATCH",
        body: JSON.stringify({ name: "x" }),
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

describe("DELETE /api/treatment-types/[id]", () => {
  it("hard-deletes a treatment type with no appointment history", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder({ data: null, error: null, count: 0 } as never));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    const res = await DELETE(new NextRequest("http://localhost/api/treatment-types/1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
  });

  it("soft-deletes (deactivates) a treatment type with appointment history", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder({ data: null, error: null, count: 3 } as never));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    const res = await DELETE(new NextRequest("http://localhost/api/treatment-types/1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, deactivated: true });
  });

  it("returns 500 with the db error message when the soft-delete update fails", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder({ data: null, error: null, count: 3 } as never));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await DELETE(new NextRequest("http://localhost/api/treatment-types/1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });

  it("returns 500 with the db error message when the hard delete fails", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder({ data: null, error: null, count: 0 } as never));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await DELETE(new NextRequest("http://localhost/api/treatment-types/1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

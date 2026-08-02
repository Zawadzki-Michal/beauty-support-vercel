import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";
import { GET, POST } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/treatment-types", () => {
  it("returns the active treatment types", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([{ id: 1, name: "Manicure" }])));
    const res = await GET();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([{ id: 1, name: "Manicure" }]);
  });

  it("returns 500 with the db error message on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await GET();
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

describe("POST /api/treatment-types", () => {
  it("rejects a body missing name", async () => {
    const res = await POST(
      new NextRequest("http://localhost/api/treatment-types", {
        method: "POST",
        body: JSON.stringify({ price_pln: 100, duration_minutes: 30 }),
      })
    );
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "name, price_pln, duration_minutes are required" });
  });

  it("rejects a body missing duration_minutes", async () => {
    const res = await POST(
      new NextRequest("http://localhost/api/treatment-types", {
        method: "POST",
        body: JSON.stringify({ name: "Manicure", price_pln: 100 }),
      })
    );
    expect(res.status).toBe(400);
  });

  it("accepts price_pln of 0", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(ok({ id: 1, name: "Konsultacja", price_pln: 0, duration_minutes: 15 }))
    );
    const res = await POST(
      new NextRequest("http://localhost/api/treatment-types", {
        method: "POST",
        body: JSON.stringify({ name: "Konsultacja", price_pln: 0, duration_minutes: 15 }),
      })
    );
    expect(res.status).toBe(201);
  });

  it("creates a treatment type and returns 201", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(ok({ id: 2, name: "Manicure", price_pln: 100, duration_minutes: 30 }))
    );
    const res = await POST(
      new NextRequest("http://localhost/api/treatment-types", {
        method: "POST",
        body: JSON.stringify({ name: "Manicure", price_pln: 100, duration_minutes: 30 }),
      })
    );
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ id: 2, name: "Manicure", price_pln: 100, duration_minutes: 30 });
  });

  it("returns 500 with the db error message on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await POST(
      new NextRequest("http://localhost/api/treatment-types", {
        method: "POST",
        body: JSON.stringify({ name: "Manicure", price_pln: 100, duration_minutes: 30 }),
      })
    );
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

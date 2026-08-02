import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";
import { GET, POST } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/clients", () => {
  it("returns the client list", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([{ id: 1, name: "Ala" }])));
    const res = await GET(new NextRequest("http://localhost/api/clients"));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([{ id: 1, name: "Ala" }]);
  });

  it("returns 500 with the db error message on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await GET(new NextRequest("http://localhost/api/clients"));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

describe("POST /api/clients", () => {
  it("rejects a body missing name/phone", async () => {
    const res = await POST(
      new NextRequest("http://localhost/api/clients", { method: "POST", body: JSON.stringify({}) })
    );
    expect(res.status).toBe(400);
  });

  it("creates a client and returns 201", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 2, name: "Basia", phone: "123" })));
    const res = await POST(
      new NextRequest("http://localhost/api/clients", {
        method: "POST",
        body: JSON.stringify({ name: "Basia", phone: "123" }),
      })
    );
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ id: 2, name: "Basia", phone: "123" });
  });
});

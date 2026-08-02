import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";
import { GET } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/calendar/history/search", () => {
  it("returns an empty list when q is missing", async () => {
    const res = await GET(new NextRequest("http://localhost/api/calendar/history/search"));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([]);
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("returns an empty list when q is blank", async () => {
    const res = await GET(new NextRequest("http://localhost/api/calendar/history/search?q=%20%20"));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([]);
  });

  it("returns 500 with the db error message on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await GET(new NextRequest("http://localhost/api/calendar/history/search?q=manicure"));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });

  it("searches by summary and returns the matches", async () => {
    const builder = makeQueryBuilder(ok([{ id: 1, summary: "Manicure Ala", description: null, start_at: "2026-01-01T10:00:00Z" }]));
    supabase.from.mockReturnValueOnce(builder);

    const res = await GET(new NextRequest("http://localhost/api/calendar/history/search?q=manicure"));

    expect(res.status).toBe(200);
    expect(builder.ilike).toHaveBeenCalledWith("summary", "%manicure%");
    await expect(res.json()).resolves.toEqual([{ id: 1, summary: "Manicure Ala", description: null, start_at: "2026-01-01T10:00:00Z" }]);
  });
});

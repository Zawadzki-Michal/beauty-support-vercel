import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";
import { PUT } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

beforeEach(() => {
  vi.clearAllMocks();
});

function put(kind: string, body: unknown) {
  return PUT(new NextRequest(`http://localhost/api/sms-templates/${kind}`, { method: "PUT", body: JSON.stringify(body) }), {
    params: Promise.resolve({ kind }),
  });
}

describe("PUT /api/sms-templates/[kind]", () => {
  it("returns 404 for an unknown kind", async () => {
    const res = await put("reminder", { body: "hello" });
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: "Unknown template kind" });
  });

  it("rejects an empty body", async () => {
    const res = await put("booking", { body: "   " });
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "body is required" });
  });

  it("rejects a body with an unknown placeholder", async () => {
    const res = await put("booking", { body: "Wizyta {nieznany}" });
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: string };
    expect(json.error).toContain("Nieznany placeholder: {nieznany}");
  });

  it("returns 500 with the db error message when the upsert fails", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await put("booking", { body: "Twoja wizyta {zabieg} o {godzina}, {data}, {firma}" });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });

  it("upserts a valid template and returns it with is_default:false", async () => {
    const builder = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(builder);

    const res = await put("confirmation", { body: "Jutro {data} o {godzina}, {firma}, {zabieg}" });

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      kind: "confirmation",
      body: "Jutro {data} o {godzina}, {firma}, {zabieg}",
      is_default: false,
    });
    expect(builder.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "confirmation", body: "Jutro {data} o {godzina}, {firma}, {zabieg}" }),
      { onConflict: "kind" }
    );
  });
});

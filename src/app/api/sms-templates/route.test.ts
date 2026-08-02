import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";
import { GET } from "./route";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/sms-templates", () => {
  it("returns 500 with the db error message on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const res = await GET();
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });

  it("fills in the default body and is_default:true for kinds with no saved override", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([])));
    const res = await GET();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([
      {
        kind: "booking",
        body: "Twoja wizyta: {zabieg}, {data} o {godzina} - {firma}. Aby odwołać, zadzwoń lub napisz.",
        is_default: true,
      },
      {
        kind: "confirmation",
        body: "Jutro, {data} o {godzina} masz umówioną wizytę. Proszę o potwierdzenie - {firma}.",
        is_default: true,
      },
    ]);
  });

  it("uses the saved override and is_default:false for a customized kind", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([{ kind: "booking", body: "Custom body {zabieg}" }])));
    const res = await GET();
    expect(res.status).toBe(200);
    const body = (await res.json()) as Array<{ kind: string; body: string; is_default: boolean }>;
    expect(body.find((t) => t.kind === "booking")).toEqual({ kind: "booking", body: "Custom body {zabieg}", is_default: false });
    expect(body.find((t) => t.kind === "confirmation")?.is_default).toBe(true);
  });
});

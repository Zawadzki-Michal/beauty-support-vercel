import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

import { systemPrompt } from "./chatPrompt";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("systemPrompt", () => {
  it("includes the active treatment catalog when treatments exist", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(
        ok([
          { id: 1, name: "Manicure", price_pln: 80, duration_minutes: 60 },
          { id: 2, name: "Peeling", price_pln: 150, duration_minutes: 45 },
        ])
      )
    );

    const prompt = await systemPrompt();

    expect(supabase.from).toHaveBeenCalledWith("treatment_type");
    expect(prompt).toContain("Katalog zabiegów: Manicure (80 zł, 60 min, id 1); Peeling (150 zł, 45 min, id 2).");
  });

  it("omits the catalog line when there are no active treatments", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([])));
    const prompt = await systemPrompt();
    expect(prompt).not.toContain("Katalog zabiegów");
  });

  it("omits the catalog line when treatments is null (e.g. a query error)", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const prompt = await systemPrompt();
    expect(prompt).not.toContain("Katalog zabiegów");
  });

  it("always includes the persona framing, current date/time, and tool guidance", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok([])));
    const prompt = await systemPrompt();

    expect(prompt).toContain("Jesteś asystentką administracyjną gabinetu kosmetycznego");
    expect(prompt).toContain("Odpowiadaj po polsku");
    expect(prompt).toContain("Aktualna data/godzina:");
    expect(prompt).toContain("Europe/Warsaw");
    expect(prompt).toContain("add_client, update_client, list_clients, get_client");
    expect(prompt).toContain("get_business_report");
  });
});

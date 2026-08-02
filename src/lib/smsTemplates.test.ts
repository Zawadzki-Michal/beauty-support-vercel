import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok } from "@/test/supabaseMock";

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

import { DEFAULT_TEMPLATES, KINDS, getBody, render, validateBody } from "./smsTemplates";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("KINDS / DEFAULT_TEMPLATES", () => {
  it("declares booking and confirmation kinds with matching defaults", () => {
    expect(KINDS).toEqual(["booking", "confirmation"]);
    expect(Object.keys(DEFAULT_TEMPLATES).sort()).toEqual(["booking", "confirmation"]);
  });
});

describe("getBody", () => {
  it("returns the saved override when one exists", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ body: "Custom {zabieg} text" })));
    const body = await getBody("booking");
    expect(body).toBe("Custom {zabieg} text");
  });

  it("falls back to the built-in default when no row exists", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    const body = await getBody("confirmation");
    expect(body).toBe(DEFAULT_TEMPLATES.confirmation);
  });
});

describe("validateBody", () => {
  it("accepts a template using only known placeholders", () => {
    expect(() => validateBody("{zabieg} - {data} {godzina} ({firma})")).not.toThrow();
  });

  it("accepts the built-in default templates", () => {
    expect(() => validateBody(DEFAULT_TEMPLATES.booking)).not.toThrow();
    expect(() => validateBody(DEFAULT_TEMPLATES.confirmation)).not.toThrow();
  });

  it("throws a friendly Polish message for an unknown placeholder", () => {
    expect(() => validateBody("Witaj {oops}!")).toThrow(
      "Nieznany placeholder: {oops}. Dostępne: {zabieg}, {data}, {godzina}, {firma}"
    );
  });

  it("accepts a template with no placeholders at all", () => {
    expect(() => validateBody("Zwykły tekst bez placeholderów.")).not.toThrow();
  });
});

describe("render", () => {
  it("fills placeholders with the treatment name and Warsaw-local date/time", () => {
    // 2026-01-15T11:00:00Z is noon in Warsaw during CET (UTC+1).
    const text = render(
      "booking",
      DEFAULT_TEMPLATES.booking,
      { name: "Manicure hybrydowy" },
      new Date("2026-01-15T11:00:00.000Z")
    );
    expect(text).toBe(
      "Twoja wizyta: Manicure hybrydowy, 15 01.2026 o 12:00 - Anna Zawadzka Kosmetologia Estetyczna. Aby odwołać, zadzwoń lub napisz."
    );
  });

  it("converts summer instants using the CEST (UTC+2) offset", () => {
    // 2026-07-15T10:30:00Z is 12:30 in Warsaw during CEST (UTC+2).
    const text = render(
      "confirmation",
      DEFAULT_TEMPLATES.confirmation,
      { name: "Peeling" },
      new Date("2026-07-15T10:30:00.000Z")
    );
    expect(text).toContain("15 07.2026");
    expect(text).toContain("12:30");
  });

  it("pads single-digit hours and minutes", () => {
    // 2026-01-15T07:05:00Z is 08:05 in Warsaw during CET.
    const text = render("booking", DEFAULT_TEMPLATES.booking, { name: "X" }, new Date("2026-01-15T07:05:00.000Z"));
    expect(text).toContain("08:05");
  });

  it("throws the raw placeholder error (not the friendly-wrapped one) for a custom body with an unknown placeholder", () => {
    expect(() => render("booking", "Cześć {nickname}!", { name: "X" }, new Date("2026-01-15T11:00:00.000Z"))).toThrow(
      "Unknown placeholder: {nickname}"
    );
  });
});

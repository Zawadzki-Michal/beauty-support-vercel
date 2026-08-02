import { describe, expect, it } from "vitest";
import { parseWarsawLocalIso, utcToWarsawParts, warsawLocalToUtc, warsawPeriodStart } from "./warsawTime";

describe("warsawLocalToUtc", () => {
  it("converts winter (CET, UTC+1) local time to UTC", () => {
    const utc = warsawLocalToUtc(2026, 1, 15, 12, 0, 0);
    expect(utc.toISOString()).toBe("2026-01-15T11:00:00.000Z");
  });

  it("converts summer (CEST, UTC+2) local time to UTC", () => {
    const utc = warsawLocalToUtc(2026, 7, 15, 12, 0, 0);
    expect(utc.toISOString()).toBe("2026-07-15T10:00:00.000Z");
  });
});

describe("parseWarsawLocalIso", () => {
  it("parses a date-only string as midnight Warsaw time", () => {
    const utc = parseWarsawLocalIso("2026-01-15");
    expect(utc.toISOString()).toBe("2026-01-14T23:00:00.000Z");
  });

  it("parses a date+time string", () => {
    const utc = parseWarsawLocalIso("2026-07-15T09:30");
    expect(utc.toISOString()).toBe("2026-07-15T07:30:00.000Z");
  });

  it("throws on an unparseable string", () => {
    expect(() => parseWarsawLocalIso("not-a-date")).toThrow("Invalid date");
  });
});

describe("utcToWarsawParts", () => {
  it("round-trips a known UTC instant back to Warsaw local parts", () => {
    const parts = utcToWarsawParts(new Date("2026-01-15T11:00:00.000Z"));
    expect(parts).toEqual({ year: 2026, month: 1, day: 15, hour: 12, minute: 0 });
  });
});

describe("warsawPeriodStart", () => {
  it("returns a Monday for the 'week' period", () => {
    const { startUtc } = warsawPeriodStart("week");
    const weekdayInWarsaw = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Warsaw", weekday: "short" }).format(
      startUtc
    );
    expect(weekdayInWarsaw).toBe("Mon");
  });

  it("returns the 1st of the month for the 'month' period", () => {
    const { startUtc } = warsawPeriodStart("month");
    const dayInWarsaw = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Warsaw", day: "2-digit" }).format(
      startUtc
    );
    expect(dayInWarsaw).toBe("01");
  });
});

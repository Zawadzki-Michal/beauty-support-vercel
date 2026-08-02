const TZ = "Europe/Warsaw";

/** Offset (minutes) of Europe/Warsaw from UTC at the given instant — varies
 * with CET/CEST, so this can't be a constant. */
function warsawOffsetMinutes(instant: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
    .formatToParts(instant)
    .reduce<Record<string, string>>((acc, p) => {
      acc[p.type] = p.value;
      return acc;
    }, {});

  const asIfUTC = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour === "24" ? "0" : parts.hour),
    Number(parts.minute),
    Number(parts.second)
  );
  return (asIfUTC - instant.getTime()) / 60000;
}

/** Interprets y/m/d h:min as Europe/Warsaw local time and returns the
 * corresponding UTC instant — mirrors the original app's
 * `dt.datetime.fromisoformat(...).replace(tzinfo=ZoneInfo("Europe/Warsaw"))`. */
export function warsawLocalToUtc(y: number, m: number, d: number, h = 0, min = 0, sec = 0): Date {
  const guess = new Date(Date.UTC(y, m - 1, d, h, min, sec));
  const offsetMinutes = warsawOffsetMinutes(guess);
  return new Date(guess.getTime() - offsetMinutes * 60000);
}

/** Parses "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM[:SS]" (no timezone suffix) as
 * Europe/Warsaw local time. */
export function parseWarsawLocalIso(iso: string): Date {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!match) throw new Error(`Invalid date: ${iso}`);
  const [, y, mo, d, h, min, s] = match;
  return warsawLocalToUtc(Number(y), Number(mo), Number(d), Number(h ?? 0), Number(min ?? 0), Number(s ?? 0));
}

const WEEKDAYS_MON0 = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function warsawNow(): { year: number; month: number; day: number; weekdayMon0: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  })
    .formatToParts(new Date())
    .reduce<Record<string, string>>((acc, p) => {
      acc[p.type] = p.value;
      return acc;
    }, {});
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekdayMon0: WEEKDAYS_MON0.indexOf(parts.weekday),
  };
}

/** Y/M/D/H/min of a UTC instant as seen in Europe/Warsaw local time — used
 * for rendering user-facing dates/times (e.g. SMS template placeholders). */
export function utcToWarsawParts(instant: Date): { year: number; month: number; day: number; hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .formatToParts(instant)
    .reduce<Record<string, string>>((acc, p) => {
      acc[p.type] = p.value;
      return acc;
    }, {});
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour === "24" ? "0" : parts.hour),
    minute: Number(parts.minute),
  };
}

/** [startUtc, endUtc) bounds for "tomorrow", evaluated against the current
 * Europe/Warsaw calendar date — mirrors the original app's
 * `_tomorrow_reminder_rows` helper. */
export function warsawTomorrowBounds(): { startUtc: Date; endUtc: Date } {
  const { year, month, day } = warsawNow();
  const tomorrowCal = new Date(Date.UTC(year, month - 1, day + 1));
  const startUtc = warsawLocalToUtc(tomorrowCal.getUTCFullYear(), tomorrowCal.getUTCMonth() + 1, tomorrowCal.getUTCDate());
  const dayAfterCal = new Date(Date.UTC(year, month - 1, day + 2));
  const endUtc = warsawLocalToUtc(dayAfterCal.getUTCFullYear(), dayAfterCal.getUTCMonth() + 1, dayAfterCal.getUTCDate());
  return { startUtc, endUtc };
}

/** Start-of-period boundary (as a UTC instant) for "today"/"week"/"month",
 * evaluated against the current Europe/Warsaw calendar date — mirrors the
 * original app's `_period_bounds()` helper. Week starts Monday. */
export function warsawPeriodStart(period: "today" | "week" | "month"): { startUtc: Date; label: string } {
  const { year, month, day, weekdayMon0 } = warsawNow();

  if (period === "today") {
    return { startUtc: warsawLocalToUtc(year, month, day), label: "dziś" };
  }
  if (period === "week") {
    // Calendar-only arithmetic (not a real UTC instant) to walk back to
    // Monday without touching Warsaw's DST offset.
    const cal = new Date(Date.UTC(year, month - 1, day));
    cal.setUTCDate(cal.getUTCDate() - weekdayMon0);
    return {
      startUtc: warsawLocalToUtc(cal.getUTCFullYear(), cal.getUTCMonth() + 1, cal.getUTCDate()),
      label: "w tym tygodniu",
    };
  }
  return { startUtc: warsawLocalToUtc(year, month, 1), label: "w tym miesiącu" };
}

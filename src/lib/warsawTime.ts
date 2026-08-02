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

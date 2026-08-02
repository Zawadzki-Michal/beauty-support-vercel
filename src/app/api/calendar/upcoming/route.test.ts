import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const listEvents = vi.fn();
vi.mock("@/lib/googleCalendar", () => ({
  listEvents: (...args: unknown[]) => listEvents(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/calendar/upcoming", () => {
  it("returns ok:true with the events on success", async () => {
    const events = [{ googleEventId: "evt-1", summary: "Manicure", description: null, startAt: "2026-01-05T10:00:00Z" }];
    listEvents.mockResolvedValueOnce(events);

    const res = await GET(new NextRequest("http://localhost/api/calendar/upcoming"));

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, events });
  });

  it("returns 502 with an empty events array when listEvents throws", async () => {
    listEvents.mockRejectedValueOnce(new Error("Google Calendar list failed: 500 oops"));

    const res = await GET(new NextRequest("http://localhost/api/calendar/upcoming"));

    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({ ok: false, detail: "Google Calendar list failed: 500 oops", events: [] });
  });

  it("passes a wider window when days_ahead is provided", async () => {
    listEvents.mockResolvedValueOnce([]);

    await GET(new NextRequest("http://localhost/api/calendar/upcoming?days_ahead=7"));

    expect(listEvents).toHaveBeenCalledTimes(1);
    const [timeMin, timeMax] = listEvents.mock.calls[0] as [string, string];
    const spanDays = (new Date(timeMax).getTime() - new Date(timeMin).getTime()) / 86400000;
    expect(spanDays).toBeCloseTo(7, 5);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createEvent,
  deleteEvent,
  listEvents,
  syncAppointmentCalendarEvent,
  updateEvent,
} from "./googleCalendar";

function jsonResponse(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => body,
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
  } as Response;
}

// expires_in: 0 makes the cached token immediately "expired" (expiresAt =
// now - 60s), so every test gets a fresh token fetch regardless of test
// order / module-level cache state.
function tokenResponse(accessToken = "tok") {
  return jsonResponse({ access_token: accessToken, expires_in: 0 });
}

let fetchMock: ReturnType<typeof vi.fn>;

function configure() {
  vi.stubEnv("GOOGLE_OAUTH_CLIENT_ID", "client-id");
  vi.stubEnv("GOOGLE_OAUTH_CLIENT_SECRET", "client-secret");
  vi.stubEnv("GOOGLE_CALENDAR_REFRESH_TOKEN", "refresh-token");
}

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("createEvent", () => {
  it("returns null without calling fetch when not configured", async () => {
    const result = await createEvent({ title: "x", startIso: "2026-01-01T10:00:00Z", endIso: "2026-01-01T11:00:00Z" });
    expect(result).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refreshes a token then creates the event", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(tokenResponse("tok-1")).mockResolvedValueOnce(jsonResponse({ id: "evt-1" }));

    const result = await createEvent({
      title: "Ala — Manicure",
      startIso: "2026-01-01T10:00:00.000Z",
      endIso: "2026-01-01T11:00:00.000Z",
      description: "note",
    });

    expect(result).toBe("evt-1");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const [tokenUrl, tokenInit] = fetchMock.mock.calls[0];
    expect(tokenUrl).toBe("https://oauth2.googleapis.com/token");
    const tokenBody = tokenInit.body as URLSearchParams;
    expect(tokenBody.get("client_id")).toBe("client-id");
    expect(tokenBody.get("client_secret")).toBe("client-secret");
    expect(tokenBody.get("refresh_token")).toBe("refresh-token");
    expect(tokenBody.get("grant_type")).toBe("refresh_token");

    const [eventUrl, eventInit] = fetchMock.mock.calls[1];
    expect(eventUrl).toBe("https://www.googleapis.com/calendar/v3/calendars/primary/events");
    expect(eventInit.method).toBe("POST");
    expect(eventInit.headers.authorization).toBe("Bearer tok-1");
    const body = JSON.parse(eventInit.body as string);
    expect(body).toEqual({
      summary: "Ala — Manicure",
      start: { dateTime: "2026-01-01T10:00:00.000Z", timeZone: "Europe/Warsaw" },
      end: { dateTime: "2026-01-01T11:00:00.000Z", timeZone: "Europe/Warsaw" },
      description: "note",
    });
  });

  it("omits description when not provided", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(jsonResponse({ id: "evt-2" }));
    await createEvent({ title: "x", startIso: "a", endIso: "b" });
    const body = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    expect(body).not.toHaveProperty("description");
  });

  it("throws when the token refresh fails", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(jsonResponse("bad refresh token", { ok: false, status: 400 }));
    await expect(createEvent({ title: "x", startIso: "a", endIso: "b" })).rejects.toThrow(
      "Google token refresh failed: 400"
    );
  });

  it("throws when the event creation call fails", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(jsonResponse("quota", { ok: false, status: 429 }));
    await expect(createEvent({ title: "x", startIso: "a", endIso: "b" })).rejects.toThrow("Google Calendar create failed: 429");
  });
});

describe("updateEvent", () => {
  it("no-ops without calling fetch when not configured", async () => {
    await updateEvent("evt-1", { title: "x" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("no-ops without calling fetch when eventId is null", async () => {
    configure();
    await updateEvent(null, { title: "x" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("no-ops (skips even the token fetch) when no fields changed", async () => {
    configure();
    await updateEvent("evt-1", {});
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("PATCHes only the provided fields", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(tokenResponse("tok-2")).mockResolvedValueOnce(jsonResponse({}));
    await updateEvent("evt-1", { title: "New title" });

    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("https://www.googleapis.com/calendar/v3/calendars/primary/events/evt-1");
    expect(init.method).toBe("PATCH");
    expect(init.headers.authorization).toBe("Bearer tok-2");
    expect(JSON.parse(init.body as string)).toEqual({ summary: "New title" });
  });

  it("does not throw when the event is already gone (404)", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(jsonResponse("gone", { ok: false, status: 404 }));
    await expect(updateEvent("evt-1", { title: "x" })).resolves.toBeUndefined();
  });

  it("throws on a non-404 failure", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(jsonResponse("boom", { ok: false, status: 500 }));
    await expect(updateEvent("evt-1", { title: "x" })).rejects.toThrow("Google Calendar update failed: 500");
  });
});

describe("deleteEvent", () => {
  it("no-ops when not configured", async () => {
    await deleteEvent("evt-1");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("no-ops when eventId is null", async () => {
    configure();
    await deleteEvent(null);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("DELETEs the event with a bearer token", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(tokenResponse("tok-3")).mockResolvedValueOnce(jsonResponse({}));
    await deleteEvent("evt-1");
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("https://www.googleapis.com/calendar/v3/calendars/primary/events/evt-1");
    expect(init.method).toBe("DELETE");
    expect(init.headers.authorization).toBe("Bearer tok-3");
  });

  it("does not throw on 404", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(jsonResponse("gone", { ok: false, status: 404 }));
    await expect(deleteEvent("evt-1")).resolves.toBeUndefined();
  });

  it("throws on a non-404 failure", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(jsonResponse("boom", { ok: false, status: 500 }));
    await expect(deleteEvent("evt-1")).rejects.toThrow("Google Calendar delete failed: 500");
  });
});

describe("listEvents", () => {
  it("returns an empty array without calling fetch when not configured", async () => {
    expect(await listEvents("a", "b")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps items, defaulting missing summary and skipping items without a start", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(
      jsonResponse({
        items: [
          { id: "e1", summary: "Manicure", start: { dateTime: "2026-01-01T10:00:00Z" } },
          { id: "e2", start: { date: "2026-01-02" } },
          { id: "e3" },
          { id: "e4", description: "desc", start: { dateTime: "2026-01-03T10:00:00Z" } },
        ],
      })
    );

    const events = await listEvents("2026-01-01T00:00:00Z", "2026-01-08T00:00:00Z");

    expect(events).toEqual([
      { googleEventId: "e1", summary: "Manicure", description: null, startAt: "2026-01-01T10:00:00Z" },
      { googleEventId: "e2", summary: "(bez tytułu)", description: null, startAt: "2026-01-02" },
      { googleEventId: "e4", summary: "(bez tytułu)", description: "desc", startAt: "2026-01-03T10:00:00Z" },
    ]);
  });

  it("paginates through nextPageToken and concatenates results", async () => {
    configure();
    fetchMock
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(
        jsonResponse({ items: [{ id: "p1", start: { dateTime: "2026-01-01T10:00:00Z" } }], nextPageToken: "next" })
      )
      .mockResolvedValueOnce(jsonResponse({ items: [{ id: "p2", start: { dateTime: "2026-01-02T10:00:00Z" } }] }));

    const events = await listEvents("a", "b");

    expect(events.map((e) => e.googleEventId)).toEqual(["p1", "p2"]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const secondPageUrl = fetchMock.mock.calls[2][0] as string;
    expect(secondPageUrl).toContain("pageToken=next");
  });

  it("throws when the list call fails", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(jsonResponse("boom", { ok: false, status: 500 }));
    await expect(listEvents("a", "b")).rejects.toThrow("Google Calendar list failed: 500");
  });
});

describe("syncAppointmentCalendarEvent", () => {
  const client = { name: "Ala" };
  const treatment = { name: "Manicure", duration_minutes: 60 };

  it("deletes the linked event and returns null when cancelled", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(jsonResponse({}));
    const appt = { calendar_event_id: "evt-1", status: "cancelled", scheduled_at: "2026-01-01T10:00:00Z", note: null };

    const result = await syncAppointmentCalendarEvent(appt, client, treatment);

    expect(result).toBeNull();
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("https://www.googleapis.com/calendar/v3/calendars/primary/events/evt-1");
    expect(init.method).toBe("DELETE");
  });

  it("returns null and calls no fetch when cancelled with no linked event", async () => {
    configure();
    const appt = { calendar_event_id: null, status: "cancelled", scheduled_at: "2026-01-01T10:00:00Z", note: null };
    const result = await syncAppointmentCalendarEvent(appt, client, treatment);
    expect(result).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("updates the linked event (title/time/description) and keeps the same id", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(jsonResponse({}));
    const appt = {
      calendar_event_id: "evt-1",
      status: "scheduled",
      scheduled_at: "2026-01-01T10:00:00.000Z",
      note: "przyniesie swój lakier",
    };

    const result = await syncAppointmentCalendarEvent(appt, client, treatment);

    expect(result).toBe("evt-1");
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("https://www.googleapis.com/calendar/v3/calendars/primary/events/evt-1");
    expect(init.method).toBe("PATCH");
    const body = JSON.parse(init.body as string);
    expect(body.summary).toBe("Ala — Manicure");
    expect(body.start).toEqual({ dateTime: "2026-01-01T10:00:00.000Z", timeZone: "Europe/Warsaw" });
    expect(body.end).toEqual({ dateTime: "2026-01-01T11:00:00.000Z", timeZone: "Europe/Warsaw" });
    expect(body.description).toBe("przyniesie swój lakier");
  });

  it("creates a new event when there is no linked event yet", async () => {
    configure();
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(jsonResponse({ id: "new-evt" }));
    const appt = { calendar_event_id: null, status: "scheduled", scheduled_at: "2026-01-01T10:00:00.000Z", note: null };

    const result = await syncAppointmentCalendarEvent(appt, client, treatment);

    expect(result).toBe("new-evt");
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("https://www.googleapis.com/calendar/v3/calendars/primary/events");
    expect(init.method).toBe("POST");
  });
});

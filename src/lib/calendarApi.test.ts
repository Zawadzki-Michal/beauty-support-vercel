import { afterEach, describe, expect, it, vi } from "vitest";
import { appointmentsApi, calendarImportApi, treatmentTypesApi } from "./calendarApi";

function mockFetch(body: unknown, status = 200) {
  const fn = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("treatmentTypesApi.list", () => {
  it("calls GET /api/treatment-types and resolves with the parsed list", async () => {
    const types = [{ id: 1, name: "Cut", price_pln: 50, duration_minutes: 30, active: true }];
    const fetchMock = mockFetch(types);
    const result = await treatmentTypesApi.list();
    expect(fetchMock).toHaveBeenCalledWith("/api/treatment-types");
    expect(result).toEqual(types);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(treatmentTypesApi.list()).rejects.toThrow("boom");
  });

  it("throws a default message when the server gives no error field", async () => {
    mockFetch({}, 500);
    await expect(treatmentTypesApi.list()).rejects.toThrow("Request failed (500)");
  });
});

describe("treatmentTypesApi.create", () => {
  it("POSTs the input as JSON and resolves with the created treatment type", async () => {
    const input = { name: "Manicure", price_pln: 80, duration_minutes: 45 };
    const fetchMock = mockFetch({ id: 2, ...input, active: true }, 201);
    const result = await treatmentTypesApi.create(input);
    expect(fetchMock).toHaveBeenCalledWith("/api/treatment-types", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    expect(result).toEqual({ id: 2, ...input, active: true });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "invalid price" }, 400);
    await expect(treatmentTypesApi.create({ name: "X", price_pln: -1, duration_minutes: 1 })).rejects.toThrow(
      "invalid price"
    );
  });
});

describe("treatmentTypesApi.update", () => {
  it("PATCHes the input as JSON and resolves with the updated treatment type", async () => {
    const fetchMock = mockFetch({ id: 2, name: "Manicure", price_pln: 90, duration_minutes: 45, active: true });
    const result = await treatmentTypesApi.update(2, { price_pln: 90 });
    expect(fetchMock).toHaveBeenCalledWith("/api/treatment-types/2", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ price_pln: 90 }),
    });
    expect(result).toEqual({ id: 2, name: "Manicure", price_pln: 90, duration_minutes: 45, active: true });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "not found" }, 404);
    await expect(treatmentTypesApi.update(2, {})).rejects.toThrow("not found");
  });
});

describe("treatmentTypesApi.remove", () => {
  it("calls DELETE /api/treatment-types/:id and resolves with the result", async () => {
    const fetchMock = mockFetch({ ok: true, deactivated: true });
    const result = await treatmentTypesApi.remove(2);
    expect(fetchMock).toHaveBeenCalledWith("/api/treatment-types/2", { method: "DELETE" });
    expect(result).toEqual({ ok: true, deactivated: true });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "in use" }, 409);
    await expect(treatmentTypesApi.remove(2)).rejects.toThrow("in use");
  });
});

describe("calendarImportApi.upcoming", () => {
  it("calls GET /api/calendar/upcoming with the default days_ahead of 30", async () => {
    const fetchMock = mockFetch({ ok: true, events: [] });
    const result = await calendarImportApi.upcoming();
    expect(fetchMock).toHaveBeenCalledWith("/api/calendar/upcoming?days_ahead=30");
    expect(result).toEqual({ ok: true, events: [] });
  });

  it("calls GET /api/calendar/upcoming with a custom days_ahead", async () => {
    const fetchMock = mockFetch({ ok: true, events: [] });
    await calendarImportApi.upcoming(7);
    expect(fetchMock).toHaveBeenCalledWith("/api/calendar/upcoming?days_ahead=7");
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "not connected" }, 400);
    await expect(calendarImportApi.upcoming()).rejects.toThrow("not connected");
  });
});

describe("calendarImportApi.importUpcoming", () => {
  it("POSTs days_ahead as JSON and resolves with the import summary", async () => {
    const summary = { ok: true, imported: 3, matched_client: 2, placeholder_client: 1, total_fetched: 3 };
    const fetchMock = mockFetch(summary);
    const result = await calendarImportApi.importUpcoming(14);
    expect(fetchMock).toHaveBeenCalledWith("/api/calendar/import-upcoming", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ days_ahead: 14 }),
    });
    expect(result).toEqual(summary);
  });

  it("defaults days_ahead to 30 when not given", async () => {
    const fetchMock = mockFetch({ ok: true, imported: 0, matched_client: 0, placeholder_client: 0, total_fetched: 0 });
    await calendarImportApi.importUpcoming();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/calendar/import-upcoming",
      expect.objectContaining({ body: JSON.stringify({ days_ahead: 30 }) })
    );
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(calendarImportApi.importUpcoming()).rejects.toThrow("boom");
  });
});

describe("calendarImportApi.importHistory", () => {
  it("POSTs months_back as JSON and resolves with the import summary", async () => {
    const summary = { ok: true, imported: 5, total_fetched: 5 };
    const fetchMock = mockFetch(summary);
    const result = await calendarImportApi.importHistory(3);
    expect(fetchMock).toHaveBeenCalledWith("/api/calendar/import-history", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ months_back: 3 }),
    });
    expect(result).toEqual(summary);
  });

  it("defaults months_back to 6 when not given", async () => {
    const fetchMock = mockFetch({ ok: true, imported: 0, total_fetched: 0 });
    await calendarImportApi.importHistory();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/calendar/import-history",
      expect.objectContaining({ body: JSON.stringify({ months_back: 6 }) })
    );
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(calendarImportApi.importHistory()).rejects.toThrow("boom");
  });
});

describe("calendarImportApi.searchHistory", () => {
  it("calls GET /api/calendar/history/search with an encoded query and resolves with the parsed list", async () => {
    const entries = [{ id: 1, summary: "Old cut", description: null, start_at: "2025-01-01T10:00" }];
    const fetchMock = mockFetch(entries);
    const result = await calendarImportApi.searchHistory("Ala Kowalska");
    expect(fetchMock).toHaveBeenCalledWith("/api/calendar/history/search?q=Ala%20Kowalska");
    expect(result).toEqual(entries);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(calendarImportApi.searchHistory("x")).rejects.toThrow("boom");
  });
});

describe("appointmentsApi.list", () => {
  it("calls GET /api/appointments with start and end and resolves with the parsed list", async () => {
    const appointments = [
      {
        id: 1,
        client_id: 2,
        client_name: "Ala",
        treatment_type_id: 3,
        treatment_name: "Cut",
        scheduled_at: "2026-01-05T10:00",
        status: "scheduled",
        price_charged_pln: null,
        note: null,
        booking_sms_sent_at: null,
        reminder_sent_at: null,
      },
    ];
    const fetchMock = mockFetch(appointments);
    const result = await appointmentsApi.list("2026-01-01", "2026-01-31");
    expect(fetchMock).toHaveBeenCalledWith("/api/appointments?start=2026-01-01&end=2026-01-31");
    expect(result).toEqual(appointments);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(appointmentsApi.list("2026-01-01", "2026-01-31")).rejects.toThrow("boom");
  });
});

describe("appointmentsApi.create", () => {
  it("POSTs the input as JSON and resolves with the created appointment", async () => {
    const input = { client_id: 2, treatment_type_id: 3, scheduled_at: "2026-01-05T10:00" };
    const fetchMock = mockFetch(
      {
        id: 1,
        client_id: 2,
        client_name: "Ala",
        treatment_type_id: 3,
        treatment_name: "Cut",
        scheduled_at: "2026-01-05T10:00",
        status: "scheduled",
        price_charged_pln: null,
        note: null,
        booking_sms_sent_at: null,
        reminder_sent_at: null,
      },
      201
    );
    const result = await appointmentsApi.create(input);
    expect(fetchMock).toHaveBeenCalledWith("/api/appointments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    expect(result).toMatchObject({ id: 1, client_id: 2 });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "slot taken" }, 409);
    await expect(
      appointmentsApi.create({ client_id: 2, treatment_type_id: 3, scheduled_at: "2026-01-05T10:00" })
    ).rejects.toThrow("slot taken");
  });
});

describe("appointmentsApi.update", () => {
  it("PATCHes the patch as JSON and resolves with the updated appointment", async () => {
    const fetchMock = mockFetch({ id: 1, status: "confirmed" });
    const result = await appointmentsApi.update(1, { status: "confirmed" });
    expect(fetchMock).toHaveBeenCalledWith("/api/appointments/1", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "confirmed" }),
    });
    expect(result).toEqual({ id: 1, status: "confirmed" });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "not found" }, 404);
    await expect(appointmentsApi.update(1, { status: "cancelled" })).rejects.toThrow("not found");
  });
});

describe("appointmentsApi.remove", () => {
  it("calls DELETE /api/appointments/:id and resolves with ok", async () => {
    const fetchMock = mockFetch({ ok: true });
    const result = await appointmentsApi.remove(1);
    expect(fetchMock).toHaveBeenCalledWith("/api/appointments/1", { method: "DELETE" });
    expect(result).toEqual({ ok: true });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "not found" }, 404);
    await expect(appointmentsApi.remove(1)).rejects.toThrow("not found");
  });
});

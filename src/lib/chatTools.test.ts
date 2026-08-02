import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError, type QueryResult } from "@/test/supabaseMock";

type CountResult = QueryResult<null> & { count: number };

const supabase = makeSupabaseMock({});
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

const syncAppointmentCalendarEventMock = vi.fn();
const deleteEventMock = vi.fn();
vi.mock("@/lib/googleCalendar", () => ({
  syncAppointmentCalendarEvent: (...args: unknown[]) => syncAppointmentCalendarEventMock(...args),
  deleteEvent: (...args: unknown[]) => deleteEventMock(...args),
}));

import { TOOLS, makeExecutor } from "./chatTools";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("TOOLS", () => {
  it("declares 14 function tools, each with a name and object-typed parameters", () => {
    expect(TOOLS).toHaveLength(14);
    for (const tool of TOOLS) {
      expect(tool.type).toBe("function");
      expect(tool.function.name.length).toBeGreaterThan(0);
      expect(tool.function.parameters.type).toBe("object");
    }
  });

  it("includes every tool name the executor switch handles", () => {
    const names = TOOLS.map((t) => t.function.name);
    expect(names).toEqual([
      "add_client",
      "update_client",
      "list_clients",
      "get_client",
      "add_treatment_type",
      "list_treatment_types",
      "create_appointment",
      "update_appointment",
      "cancel_appointment",
      "complete_appointment",
      "list_appointments",
      "log_business_expense",
      "log_business_income",
      "get_business_report",
    ]);
  });
});

describe("makeExecutor", () => {
  describe("add_client", () => {
    it("defaults optional fields and confirms the insert", async () => {
      const builder = makeQueryBuilder(ok({ id: 1, name: "Ala" }));
      supabase.from.mockReturnValueOnce(builder);
      const execute = makeExecutor();

      const result = await execute("add_client", { name: "Ala", phone: "692142295" });

      expect(builder.insert).toHaveBeenCalledWith({
        name: "Ala",
        phone: "692142295",
        has_whatsapp: false,
        facebook_handle: null,
        preferred_channel: "sms",
        notes: null,
      });
      expect(result).toBe("Dodano klientkę Ala (id 1).");
    });

    it("returns a Polish error message on db failure", async () => {
      supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("duplicate")));
      const result = await makeExecutor()("add_client", { name: "Ala", phone: "1" });
      expect(result).toBe("Błąd: duplicate");
    });
  });

  describe("update_client", () => {
    it("only includes explicitly provided fields in the update", async () => {
      const builder = makeQueryBuilder(ok({ id: 2, name: "Basia" }));
      supabase.from.mockReturnValueOnce(builder);

      const result = await makeExecutor()("update_client", { client_id: 2, phone: "692000000" });

      expect(builder.update).toHaveBeenCalledWith({ phone: "692000000" });
      expect(builder.eq).toHaveBeenCalledWith("id", 2);
      expect(result).toBe("Zaktualizowano klientkę Basia (id 2).");
    });

    it("reports when the client isn't found", async () => {
      supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
      const result = await makeExecutor()("update_client", { client_id: 999, name: "X" });
      expect(result).toBe("Nie znaleziono klientki.");
    });
  });

  describe("list_clients", () => {
    it("filters with ilike when a search term is given", async () => {
      const builder = makeQueryBuilder(ok([{ id: 1, name: "Ala", phone: "1" }]));
      supabase.from.mockReturnValueOnce(builder);

      const result = await makeExecutor()("list_clients", { search: "Al" });

      expect(builder.ilike).toHaveBeenCalledWith("name", "%Al%");
      expect(result).toBe(JSON.stringify([{ id: 1, name: "Ala", phone: "1" }]));
    });

    it("does not filter when no search term is given", async () => {
      const builder = makeQueryBuilder(ok([]));
      supabase.from.mockReturnValueOnce(builder);
      await makeExecutor()("list_clients", {});
      expect(builder.ilike).not.toHaveBeenCalled();
    });

    it("returns a Polish error message on db failure", async () => {
      supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("timeout")));
      const result = await makeExecutor()("list_clients", {});
      expect(result).toBe("Błąd: timeout");
    });
  });

  describe("get_client", () => {
    it("reports when the client isn't found", async () => {
      supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
      const result = await makeExecutor()("get_client", { client_id: 1 });
      expect(result).toBe("Nie znaleziono klientki.");
    });

    it("combines the client row with their last appointment", async () => {
      supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1, name: "Ala", phone: "1" })));
      const apptBuilder = makeQueryBuilder(ok({ scheduled_at: "2026-01-01", status: "completed" }));
      supabase.from.mockReturnValueOnce(apptBuilder);

      const result = await makeExecutor()("get_client", { client_id: 1 });

      expect(apptBuilder.eq).toHaveBeenCalledWith("client_id", 1);
      expect(apptBuilder.limit).toHaveBeenCalledWith(1);
      expect(result).toBe(
        JSON.stringify({ id: 1, name: "Ala", phone: "1", last_appointment: { scheduled_at: "2026-01-01", status: "completed" } })
      );
    });
  });

  describe("add_treatment_type", () => {
    it("inserts as active and confirms", async () => {
      const builder = makeQueryBuilder(ok({ id: 3, name: "Manicure", price_pln: 80, duration_minutes: 60 }));
      supabase.from.mockReturnValueOnce(builder);

      const result = await makeExecutor()("add_treatment_type", { name: "Manicure", price_pln: 80, duration_minutes: 60 });

      expect(builder.insert).toHaveBeenCalledWith({ name: "Manicure", price_pln: 80, duration_minutes: 60, active: true });
      expect(result).toBe("Dodano zabieg Manicure (80 zł, 60 min, id 3).");
    });
  });

  describe("list_treatment_types", () => {
    it("filters to active treatments ordered by name", async () => {
      const builder = makeQueryBuilder(ok([{ id: 1, name: "Manicure", price_pln: 80, duration_minutes: 60 }]));
      supabase.from.mockReturnValueOnce(builder);

      await makeExecutor()("list_treatment_types", {});

      expect(builder.eq).toHaveBeenCalledWith("active", true);
      expect(builder.order).toHaveBeenCalledWith("name");
    });

    it("returns a Polish error message on db failure", async () => {
      supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
      const result = await makeExecutor()("list_treatment_types", {});
      expect(result).toBe("Błąd: boom");
    });
  });

  describe("create_appointment", () => {
    it("syncs the calendar and persists the returned event id when client + treatment are present", async () => {
      const insertBuilder = makeQueryBuilder(
        ok({
          id: 10,
          client: { name: "Ala" },
          treatment_type: { name: "Manicure", duration_minutes: 60 },
        })
      );
      const updateBuilder = makeQueryBuilder(ok(null));
      supabase.from.mockReturnValueOnce(insertBuilder).mockReturnValueOnce(updateBuilder);
      syncAppointmentCalendarEventMock.mockResolvedValueOnce("evt-1");

      const result = await makeExecutor()("create_appointment", {
        client_id: 1,
        treatment_type_id: 2,
        scheduled_at_iso: "2026-01-15T10:00:00Z",
      });

      expect(syncAppointmentCalendarEventMock).toHaveBeenCalled();
      expect(updateBuilder.update).toHaveBeenCalledWith({ calendar_event_id: "evt-1" });
      expect(updateBuilder.eq).toHaveBeenCalledWith("id", 10);
      expect(result).toContain("Umówiono wizytę dla Ala (Manicure)");
      expect(result).toContain("id wizyty 10");
    });

    it("skips calendar sync when the embedded client or treatment is missing", async () => {
      supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 11, client: null, treatment_type: null })));

      await makeExecutor()("create_appointment", {
        client_id: 1,
        treatment_type_id: 2,
        scheduled_at_iso: "2026-01-15T10:00:00Z",
      });

      expect(syncAppointmentCalendarEventMock).not.toHaveBeenCalled();
    });

    it("returns a Polish error message on db failure", async () => {
      supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
      const result = await makeExecutor()("create_appointment", {
        client_id: 1,
        treatment_type_id: 2,
        scheduled_at_iso: "2026-01-15T10:00:00Z",
      });
      expect(result).toBe("Błąd: boom");
    });
  });

  describe("update_appointment", () => {
    it("reports when the appointment isn't found", async () => {
      supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
      const result = await makeExecutor()("update_appointment", { appointment_id: 1, status: "confirmed" });
      expect(result).toBe("Nie znaleziono wizyty.");
    });

    it("persists a changed calendar event id", async () => {
      const updateBuilder = makeQueryBuilder(
        ok({
          id: 5,
          calendar_event_id: "old-evt",
          scheduled_at: "2026-01-16T10:00:00Z",
          status: "scheduled",
          client: { name: "Ala" },
          treatment_type: { name: "Manicure", duration_minutes: 60 },
        })
      );
      const calendarIdUpdateBuilder = makeQueryBuilder(ok(null));
      supabase.from.mockReturnValueOnce(updateBuilder).mockReturnValueOnce(calendarIdUpdateBuilder);
      syncAppointmentCalendarEventMock.mockResolvedValueOnce("new-evt");

      const result = await makeExecutor()("update_appointment", { appointment_id: 5, status: "confirmed" });

      expect(updateBuilder.update).toHaveBeenCalledWith({ status: "confirmed" });
      expect(calendarIdUpdateBuilder.update).toHaveBeenCalledWith({ calendar_event_id: "new-evt" });
      expect(result).toContain("Zaktualizowano wizytę Ala — Manicure");
    });

    it("skips the extra write when the synced calendar event id is unchanged", async () => {
      const updateBuilder = makeQueryBuilder(
        ok({
          id: 5,
          calendar_event_id: "same-evt",
          scheduled_at: "2026-01-16T10:00:00Z",
          status: "scheduled",
          client: { name: "Ala" },
          treatment_type: { name: "Manicure", duration_minutes: 60 },
        })
      );
      supabase.from.mockReturnValueOnce(updateBuilder);
      syncAppointmentCalendarEventMock.mockResolvedValueOnce("same-evt");

      await makeExecutor()("update_appointment", { appointment_id: 5, status: "confirmed" });

      expect(supabase.from).toHaveBeenCalledTimes(1);
    });

    it("converts scheduled_at_iso into the update payload", async () => {
      const updateBuilder = makeQueryBuilder(ok({ id: 5, calendar_event_id: null, client: null, treatment_type: null }));
      supabase.from.mockReturnValueOnce(updateBuilder);

      await makeExecutor()("update_appointment", { appointment_id: 5, scheduled_at_iso: "2026-02-01T09:00:00Z" });

      expect(updateBuilder.update).toHaveBeenCalledWith({ scheduled_at: "2026-02-01T09:00:00.000Z" });
    });
  });

  describe("cancel_appointment", () => {
    it("reports when the appointment isn't found", async () => {
      supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
      const result = await makeExecutor()("cancel_appointment", { appointment_id: 1 });
      expect(result).toBe("Nie znaleziono wizyty.");
      expect(deleteEventMock).not.toHaveBeenCalled();
    });

    it("cancels and deletes the linked calendar event when one exists", async () => {
      const resolveBuilder = makeQueryBuilder(
        ok({ id: 1, calendar_event_id: "evt-1", client: { name: "Ala" }, treatment_type: { name: "Manicure" } })
      );
      const updateBuilder = makeQueryBuilder(ok(null));
      supabase.from.mockReturnValueOnce(resolveBuilder).mockReturnValueOnce(updateBuilder);

      const result = await makeExecutor()("cancel_appointment", { appointment_id: 1 });

      expect(updateBuilder.update).toHaveBeenCalledWith({ status: "cancelled" });
      expect(deleteEventMock).toHaveBeenCalledWith("evt-1");
      expect(result).toBe("Odwołano wizytę Ala — Manicure.");
    });

    it("cancels without touching the calendar when there is no linked event", async () => {
      const resolveBuilder = makeQueryBuilder(
        ok({ id: 1, calendar_event_id: null, client: { name: "Ala" }, treatment_type: { name: "Manicure" } })
      );
      const updateBuilder = makeQueryBuilder(ok(null));
      supabase.from.mockReturnValueOnce(resolveBuilder).mockReturnValueOnce(updateBuilder);

      await makeExecutor()("cancel_appointment", { appointment_id: 1 });

      expect(deleteEventMock).not.toHaveBeenCalled();
    });
  });

  describe("complete_appointment", () => {
    it("reports when the appointment isn't found", async () => {
      supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
      const result = await makeExecutor()("complete_appointment", { appointment_id: 1, price_charged_pln: 100 });
      expect(result).toBe("Nie znaleziono wizyty.");
    });

    it("marks completed and records the charged price", async () => {
      const builder = makeQueryBuilder(ok({ client: { name: "Ala" }, treatment_type: { name: "Manicure" } }));
      supabase.from.mockReturnValueOnce(builder);

      const result = await makeExecutor()("complete_appointment", { appointment_id: 1, price_charged_pln: 120 });

      expect(builder.update).toHaveBeenCalledWith({ status: "completed", price_charged_pln: 120 });
      expect(result).toBe("Oznaczono jako wykonaną: Ala — Manicure, 120 zł.");
    });
  });

  describe("list_appointments", () => {
    it("excludes cancelled appointments and orders by scheduled_at", async () => {
      const builder = makeQueryBuilder(ok([{ id: 1 }]));
      supabase.from.mockReturnValueOnce(builder);

      await makeExecutor()("list_appointments", { period: "today" });

      expect(builder.neq).toHaveBeenCalledWith("status", "cancelled");
      expect(builder.order).toHaveBeenCalledWith("scheduled_at");
    });

    it("defaults to the upcoming-7-days period when none is given", async () => {
      const builder = makeQueryBuilder(ok([]));
      supabase.from.mockReturnValueOnce(builder);
      await makeExecutor()("list_appointments", {});
      expect(builder.gte).toHaveBeenCalled();
      expect(builder.lt).toHaveBeenCalled();
    });

    it("returns a Polish error message on db failure", async () => {
      supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
      const result = await makeExecutor()("list_appointments", {});
      expect(result).toBe("Błąd: boom");
    });
  });

  describe("log_business_expense / log_business_income", () => {
    it("logs an expense with the given category", async () => {
      const builder = makeQueryBuilder(ok(null));
      supabase.from.mockReturnValueOnce(builder);

      const result = await makeExecutor()("log_business_expense", { amount_pln: 50, category: "materiały" });

      expect(builder.insert).toHaveBeenCalledWith({ kind: "expense", amount_pln: 50, category: "materiały", note: null });
      expect(result).toBe("Zapisano koszt: 50 zł (materiały).");
    });

    it("logs income with an optional note", async () => {
      const builder = makeQueryBuilder(ok(null));
      supabase.from.mockReturnValueOnce(builder);

      const result = await makeExecutor()("log_business_income", { amount_pln: 30, category: "napiwek", note: "gotówka" });

      expect(builder.insert).toHaveBeenCalledWith({ kind: "income", amount_pln: 30, category: "napiwek", note: "gotówka" });
      expect(result).toBe("Zapisano dochód: 30 zł (napiwek).");
    });

    it("returns a Polish error message on db failure", async () => {
      supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
      const result = await makeExecutor()("log_business_expense", { amount_pln: 10, category: "x" });
      expect(result).toBe("Błąd: boom");
    });
  });

  describe("get_business_report", () => {
    it("computes income, expenses, and net across appointment + manual transactions", async () => {
      const completedBuilder = makeQueryBuilder(ok([{ price_charged_pln: 100 }, { price_charged_pln: "50" }]));
      const incomeBuilder = makeQueryBuilder(ok([{ amount_pln: 30 }]));
      const expensesBuilder = makeQueryBuilder(ok([{ amount_pln: 20 }, { amount_pln: 5 }]));
      const upcomingBuilder = makeQueryBuilder({ data: null, error: null, count: 3 } as CountResult);
      supabase.from
        .mockReturnValueOnce(completedBuilder)
        .mockReturnValueOnce(incomeBuilder)
        .mockReturnValueOnce(expensesBuilder)
        .mockReturnValueOnce(upcomingBuilder);

      const result = await makeExecutor()("get_business_report", { period: "month" });

      expect(JSON.parse(result)).toEqual({
        period: "month",
        label: "w tym miesiącu",
        income_pln: 180,
        visit_count: 2,
        expenses_pln: 25,
        net_pln: 155,
        upcoming_appointments: 3,
      });
    });

    it("defaults to the month period", async () => {
      const empty = () => makeQueryBuilder(ok([]));
      supabase.from
        .mockReturnValueOnce(empty())
        .mockReturnValueOnce(empty())
        .mockReturnValueOnce(empty())
        .mockReturnValueOnce(makeQueryBuilder({ data: null, error: null, count: 0 } as CountResult));

      const result = await makeExecutor()("get_business_report", {});

      expect(JSON.parse(result).period).toBe("month");
    });
  });

  describe("unknown tool", () => {
    it("reports an unknown tool name", async () => {
      const result = await makeExecutor()("frobnicate", {});
      expect(result).toBe("Unknown tool: frobnicate");
    });
  });
});

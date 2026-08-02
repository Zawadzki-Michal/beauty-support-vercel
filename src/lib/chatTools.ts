// Tool definitions + executor exposed to the local model via Ollama's
// tool-calling. Direct port of the original app's app/tools.py (Polish
// descriptions kept verbatim - this is what the wife sees the assistant
// reason about, and what the model was designed against), with the
// underlying *_service.py logic reimplemented here against Supabase.

import type { Tool } from "@/lib/ollamaClient";
import { getSupabase } from "@/lib/supabase";
import { warsawPeriodStart } from "@/lib/warsawTime";
import { syncAppointmentCalendarEvent } from "@/lib/googleCalendar";

export const TOOLS: Tool[] = [
  {
    type: "function",
    function: {
      name: "add_client",
      description: "Dodaje nową klientkę do bazy.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Imię i nazwisko klientki." },
          phone: { type: "string", description: "Numer telefonu." },
          has_whatsapp: { type: "boolean", description: "Czy ten numer ma WhatsApp. Domyślnie false." },
          facebook_handle: { type: "string", description: "Opcjonalny profil/nick na Facebooku." },
          preferred_channel: { type: "string", description: "'sms' (domyślnie), 'whatsapp' lub 'facebook'." },
          notes: { type: "string", description: "Opcjonalne notatki." },
        },
        required: ["name", "phone"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_client",
      description: "Aktualizuje dane istniejącej klientki. Podaj tylko pola, które się zmieniają.",
      parameters: {
        type: "object",
        properties: {
          client_id: { type: "integer", description: "Id klientki." },
          name: { type: "string" },
          phone: { type: "string" },
          has_whatsapp: { type: "boolean" },
          facebook_handle: { type: "string" },
          preferred_channel: { type: "string", description: "'sms', 'whatsapp' lub 'facebook'." },
          notes: { type: "string" },
        },
        required: ["client_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_clients",
      description: "Lista klientek wraz z id (potrzebnym do innych operacji), opcjonalnie filtrowana po imieniu.",
      parameters: {
        type: "object",
        properties: { search: { type: "string", description: "Opcjonalny fragment imienia do wyszukania." } },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_client",
      description: "Szczegóły klientki: kontakt, preferowany kanał, ostatni zabieg, notatki.",
      parameters: {
        type: "object",
        properties: { client_id: { type: "integer", description: "Id klientki." } },
        required: ["client_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_treatment_type",
      description: "Dodaje nowy zabieg do cennika.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Nazwa zabiegu." },
          price_pln: { type: "number", description: "Cena w PLN." },
          duration_minutes: { type: "integer", description: "Czas trwania w minutach." },
        },
        required: ["name", "price_pln", "duration_minutes"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_treatment_types",
      description: "Lista zabiegów z cennika wraz z id (potrzebnym do umawiania wizyt).",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "create_appointment",
      description:
        "Umawia nową wizytę. Jeśli nie znasz id klientki lub id zabiegu z tej rozmowy, najpierw wywołaj list_clients / list_treatment_types. Rozwiąż względną datę/godzinę na ISO 8601 samodzielnie przed wywołaniem.",
      parameters: {
        type: "object",
        properties: {
          client_id: { type: "integer", description: "Id klientki." },
          treatment_type_id: { type: "integer", description: "Id zabiegu." },
          scheduled_at_iso: { type: "string", description: "Data i godzina wizyty, ISO 8601, np. 2026-07-23T15:00:00." },
        },
        required: ["client_id", "treatment_type_id", "scheduled_at_iso"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_appointment",
      description: "Zmienia termin, zabieg lub status istniejącej wizyty. Podaj tylko zmieniane pola.",
      parameters: {
        type: "object",
        properties: {
          appointment_id: { type: "integer", description: "Id wizyty." },
          scheduled_at_iso: { type: "string", description: "Nowa data/godzina, ISO 8601." },
          treatment_type_id: { type: "integer", description: "Nowe id zabiegu." },
          status: { type: "string", description: "'scheduled', 'confirmed', 'cancelled', 'completed' lub 'no_show'." },
        },
        required: ["appointment_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "cancel_appointment",
      description: "Odwołuje wizytę (ustawia status na cancelled).",
      parameters: {
        type: "object",
        properties: { appointment_id: { type: "integer", description: "Id wizyty." } },
        required: ["appointment_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "complete_appointment",
      description:
        "Oznacza wizytę jako wykonaną i zapisuje faktycznie pobraną cenę — to jest źródło przychodu w raporcie biznesowym, więc wywołuj to po każdym zakończonym zabiegu.",
      parameters: {
        type: "object",
        properties: {
          appointment_id: { type: "integer", description: "Id wizyty." },
          price_charged_pln: { type: "number", description: "Faktycznie pobrana kwota w PLN." },
        },
        required: ["appointment_id", "price_charged_pln"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_appointments",
      description: "Lista wizyt (nieodwołanych) w danym okresie.",
      parameters: {
        type: "object",
        properties: { period: { type: "string", description: "'today', 'week' lub 'upcoming' (domyślnie, kolejne 7 dni)." } },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "log_business_expense",
      description: "Zapisuje koszt biznesowy (np. materiały, wynajem).",
      parameters: {
        type: "object",
        properties: {
          amount_pln: { type: "number", description: "Kwota w PLN." },
          category: { type: "string", description: "Kategoria, np. 'materiały', 'wynajem'." },
          note: { type: "string", description: "Opcjonalna notatka." },
        },
        required: ["amount_pln", "category"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "log_business_income",
      description:
        "Zapisuje dochód niezwiązany z konkretną wizytą (np. sprzedaż produktu, napiwek). Dochód z wykonanego zabiegu zapisuj przez complete_appointment, nie przez to narzędzie.",
      parameters: {
        type: "object",
        properties: {
          amount_pln: { type: "number", description: "Kwota w PLN." },
          category: { type: "string", description: "Kategoria, np. 'sprzedaż produktu', 'napiwek'." },
          note: { type: "string", description: "Opcjonalna notatka." },
        },
        required: ["amount_pln", "category"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_business_report",
      description: "Podsumowanie biznesowe: przychód z wizyt, koszty, bilans, liczba nadchodzących wizyt.",
      parameters: {
        type: "object",
        properties: { period: { type: "string", description: "'today', 'week' lub 'month' (domyślnie)." } },
      },
    },
  },
];

function j(value: unknown): string {
  return JSON.stringify(value);
}

async function resolveAppointment(supabase: ReturnType<typeof getSupabase>, appointmentId: number) {
  const { data } = await supabase
    .from("appointment")
    .select("*, client:client_id(id, name), treatment_type:treatment_type_id(id, name, duration_minutes)")
    .eq("id", appointmentId)
    .maybeSingle();
  return data;
}

export function makeExecutor() {
  return async function execute(name: string, args: Record<string, unknown>): Promise<string> {
    const supabase = getSupabase();

    switch (name) {
      case "add_client": {
        const { data, error } = await supabase
          .from("client")
          .insert({
            name: args.name,
            phone: args.phone,
            has_whatsapp: args.has_whatsapp ?? false,
            facebook_handle: args.facebook_handle ?? null,
            preferred_channel: args.preferred_channel ?? "sms",
            notes: args.notes ?? null,
          })
          .select()
          .single();
        if (error) return `Błąd: ${error.message}`;
        return `Dodano klientkę ${data.name} (id ${data.id}).`;
      }

      case "update_client": {
        const update: Record<string, unknown> = {};
        for (const f of ["name", "phone", "has_whatsapp", "facebook_handle", "preferred_channel", "notes"]) {
          if (args[f] !== undefined) update[f] = args[f];
        }
        const { data, error } = await supabase.from("client").update(update).eq("id", args.client_id).select().maybeSingle();
        if (error) return `Błąd: ${error.message}`;
        if (!data) return "Nie znaleziono klientki.";
        return `Zaktualizowano klientkę ${data.name} (id ${data.id}).`;
      }

      case "list_clients": {
        let query = supabase.from("client").select("id, name, phone").order("name");
        if (args.search) query = query.ilike("name", `%${args.search}%`);
        const { data, error } = await query;
        if (error) return `Błąd: ${error.message}`;
        return j(data);
      }

      case "get_client": {
        const { data: client } = await supabase.from("client").select("*").eq("id", args.client_id).maybeSingle();
        if (!client) return "Nie znaleziono klientki.";
        const { data: lastAppt } = await supabase
          .from("appointment")
          .select("scheduled_at, status, treatment_type:treatment_type_id(name)")
          .eq("client_id", args.client_id)
          .order("scheduled_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        return j({ ...client, last_appointment: lastAppt });
      }

      case "add_treatment_type": {
        const { data, error } = await supabase
          .from("treatment_type")
          .insert({ name: args.name, price_pln: args.price_pln, duration_minutes: args.duration_minutes, active: true })
          .select()
          .single();
        if (error) return `Błąd: ${error.message}`;
        return `Dodano zabieg ${data.name} (${data.price_pln} zł, ${data.duration_minutes} min, id ${data.id}).`;
      }

      case "list_treatment_types": {
        const { data, error } = await supabase
          .from("treatment_type")
          .select("id, name, price_pln, duration_minutes")
          .eq("active", true)
          .order("name");
        if (error) return `Błąd: ${error.message}`;
        return j(data);
      }

      case "create_appointment": {
        const scheduledAt = new Date(args.scheduled_at_iso as string).toISOString();
        const { data, error } = await supabase
          .from("appointment")
          .insert({
            client_id: args.client_id,
            treatment_type_id: args.treatment_type_id,
            scheduled_at: scheduledAt,
            status: "scheduled",
          })
          .select("*, client:client_id(name), treatment_type:treatment_type_id(name, duration_minutes)")
          .single();
        if (error) return `Błąd: ${error.message}`;
        if (data.client && data.treatment_type) {
          const eventId = await syncAppointmentCalendarEvent(data, data.client, data.treatment_type);
          if (eventId) await supabase.from("appointment").update({ calendar_event_id: eventId }).eq("id", data.id);
        }
        return `Umówiono wizytę dla ${data.client?.name} (${data.treatment_type?.name}) na ${scheduledAt} (id wizyty ${data.id}).`;
      }

      case "update_appointment": {
        const update: Record<string, unknown> = {};
        if (args.scheduled_at_iso !== undefined) update.scheduled_at = new Date(args.scheduled_at_iso as string).toISOString();
        if (args.treatment_type_id !== undefined) update.treatment_type_id = args.treatment_type_id;
        if (args.status !== undefined) update.status = args.status;
        const { data, error } = await supabase
          .from("appointment")
          .update(update)
          .eq("id", args.appointment_id)
          .select("*, client:client_id(name), treatment_type:treatment_type_id(name, duration_minutes)")
          .maybeSingle();
        if (error) return `Błąd: ${error.message}`;
        if (!data) return "Nie znaleziono wizyty.";
        if (data.client && data.treatment_type) {
          const eventId = await syncAppointmentCalendarEvent(data, data.client, data.treatment_type);
          if (eventId !== data.calendar_event_id) await supabase.from("appointment").update({ calendar_event_id: eventId }).eq("id", data.id);
        }
        return `Zaktualizowano wizytę ${data.client?.name} — ${data.treatment_type?.name}, ${data.scheduled_at}, status: ${data.status}.`;
      }

      case "cancel_appointment": {
        const appt = await resolveAppointment(supabase, args.appointment_id as number);
        if (!appt) return "Nie znaleziono wizyty.";
        await supabase.from("appointment").update({ status: "cancelled" }).eq("id", args.appointment_id);
        if (appt.calendar_event_id) {
          const { deleteEvent } = await import("@/lib/googleCalendar");
          await deleteEvent(appt.calendar_event_id);
        }
        return `Odwołano wizytę ${appt.client?.name} — ${appt.treatment_type?.name}.`;
      }

      case "complete_appointment": {
        const { data, error } = await supabase
          .from("appointment")
          .update({ status: "completed", price_charged_pln: args.price_charged_pln })
          .eq("id", args.appointment_id)
          .select("*, client:client_id(name), treatment_type:treatment_type_id(name)")
          .maybeSingle();
        if (error) return `Błąd: ${error.message}`;
        if (!data) return "Nie znaleziono wizyty.";
        return `Oznaczono jako wykonaną: ${data.client?.name} — ${data.treatment_type?.name}, ${args.price_charged_pln} zł.`;
      }

      case "list_appointments": {
        const period = (args.period as string) || "upcoming";
        let startUtc: Date;
        let endUtc: Date;
        if (period === "today") {
          startUtc = warsawPeriodStart("today").startUtc;
          endUtc = new Date(startUtc.getTime() + 86400000);
        } else if (period === "week") {
          startUtc = warsawPeriodStart("week").startUtc;
          endUtc = new Date(startUtc.getTime() + 7 * 86400000);
        } else {
          startUtc = new Date();
          endUtc = new Date(startUtc.getTime() + 7 * 86400000);
        }
        const { data, error } = await supabase
          .from("appointment")
          .select("id, scheduled_at, status, client:client_id(name), treatment_type:treatment_type_id(name)")
          .gte("scheduled_at", startUtc.toISOString())
          .lt("scheduled_at", endUtc.toISOString())
          .neq("status", "cancelled")
          .order("scheduled_at");
        if (error) return `Błąd: ${error.message}`;
        return j(data);
      }

      case "log_business_expense": {
        const { error } = await supabase
          .from("business_transaction")
          .insert({ kind: "expense", amount_pln: args.amount_pln, category: args.category, note: args.note ?? null });
        if (error) return `Błąd: ${error.message}`;
        return `Zapisano koszt: ${args.amount_pln} zł (${args.category}).`;
      }

      case "log_business_income": {
        const { error } = await supabase
          .from("business_transaction")
          .insert({ kind: "income", amount_pln: args.amount_pln, category: args.category, note: args.note ?? null });
        if (error) return `Błąd: ${error.message}`;
        return `Zapisano dochód: ${args.amount_pln} zł (${args.category}).`;
      }

      case "get_business_report": {
        const period = ((args.period as string) || "month") as "today" | "week" | "month";
        const { startUtc, label } = warsawPeriodStart(period);
        const [completed, income, expenses, upcoming] = await Promise.all([
          supabase.from("appointment").select("price_charged_pln").eq("status", "completed").gte("scheduled_at", startUtc.toISOString()),
          supabase.from("business_transaction").select("amount_pln").eq("kind", "income").gte("ts", startUtc.toISOString()),
          supabase.from("business_transaction").select("amount_pln").eq("kind", "expense").gte("ts", startUtc.toISOString()),
          supabase.from("appointment").select("id", { count: "exact", head: true }).in("status", ["scheduled", "confirmed"]).gte("scheduled_at", new Date().toISOString()),
        ]);
        const apptIncome = (completed.data ?? []).reduce((s, a) => s + Number(a.price_charged_pln || 0), 0);
        const manualIncome = (income.data ?? []).reduce((s, t) => s + Number(t.amount_pln), 0);
        const expensesTotal = (expenses.data ?? []).reduce((s, t) => s + Number(t.amount_pln), 0);
        const totalIncome = apptIncome + manualIncome;
        return j({
          period,
          label,
          income_pln: totalIncome,
          visit_count: completed.data?.length ?? 0,
          expenses_pln: expensesTotal,
          net_pln: totalIncome - expensesTotal,
          upcoming_appointments: upcoming.count ?? 0,
        });
      }

      default:
        return `Unknown tool: ${name}`;
    }
  };
}

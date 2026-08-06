"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { appointmentsApi, type Appointment } from "@/lib/calendarApi";
import { financeApi, type BusinessReport } from "@/lib/financeApi";
import { vouchersApi, type VoucherWithClient } from "@/lib/vouchersApi";
import { productsApi, type Product } from "@/lib/productsApi";

// Mirrors CalendarView's STATUS_LABEL - kept local rather than shared since
// each view already owns a small copy of this kind of display mapping.
const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  scheduled: { label: "Zaplanowana", color: "bg-stone-100 text-stone-600 dark:bg-stone-700 dark:text-stone-300" },
  confirmed: { label: "Potwierdzona", color: "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400" },
  completed: { label: "Wykonana", color: "bg-gold-50 text-gold-600 dark:bg-gold-500/10" },
  cancelled: { label: "Odwołana", color: "bg-stone-100 text-stone-400 line-through dark:bg-stone-800" },
  no_show: {
    label: "Nie stawiła się",
    color: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400",
  },
};

function toISODate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function timeUntil(target: Date, now: Date): string {
  const diffMin = Math.round((target.getTime() - now.getTime()) / 60000);
  if (diffMin <= 0) return "teraz";
  if (diffMin < 60) return `za ${diffMin} min`;
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return mins === 0 ? `za ${hours} godz.` : `za ${hours} godz. ${mins} min`;
}

export default function TodayView() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [report, setReport] = useState<BusinessReport | null>(null);
  const [vouchers, setVouchers] = useState<VoucherWithClient[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  function load() {
    const today = toISODate(new Date());
    setLoading(true);
    Promise.allSettled([
      appointmentsApi.list(today, today).then(setAppointments).catch((e) => setError(e.message)),
      financeApi.getReport("today").then(setReport).catch((e) => setError(e.message)),
      vouchersApi.listAll(true).then(setVouchers).catch((e) => setError(e.message)),
      productsApi.list(true).then(setProducts).catch((e) => setError(e.message)),
    ]).then(() => setLoading(false));
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  const now = new Date();
  const upcomingToday = appointments
    .filter((a) => (a.status === "scheduled" || a.status === "confirmed") && new Date(a.scheduled_at) >= now)
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
  const nextAppointment = upcomingToday[0] ?? null;

  const completedToday = appointments.filter((a) => a.status === "completed").length;
  const plannedToday = appointments.length - completedToday;
  const activeVoucherTotal = vouchers.reduce((sum, v) => sum + v.amount_remaining_pln, 0);
  const lowStock = products.filter((p) => p.active && p.quantity <= p.low_stock_threshold);

  const dateLabel = now.toLocaleDateString("pl-PL", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="h-full min-h-0 overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-4xl">
        {error && (
          <div className="mb-4 rounded-sm bg-red-50 px-4 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
            {error}
          </div>
        )}

        <p className="text-xs font-medium uppercase tracking-[0.2em] text-gold-600 dark:text-gold-500">{dateLabel}</p>
        <h1 className="mb-5 font-display text-3xl italic text-stone-900 dark:text-stone-100 sm:text-4xl">Dziś</h1>

        {loading ? (
          <p className="text-sm text-stone-400">Wczytywanie…</p>
        ) : (
          <>
            <section className="relative mb-5 overflow-hidden rounded-3xl bg-white p-5 shadow-lg dark:bg-stone-800 sm:p-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -right-10 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(196,165,103,0.28)_0%,rgba(196,165,103,0)_65%)] blur-sm sm:h-80 sm:w-80"
              />
              {nextAppointment ? (
                <div className="relative flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-stone-500">Najbliższa wizyta</p>
                    <p className="mt-1 font-display text-2xl italic text-stone-900 dark:text-stone-100 sm:text-3xl">
                      {nextAppointment.client_name}
                    </p>
                    <p className="mt-1 text-sm text-stone-500">{nextAppointment.treatment_name}</p>
                  </div>
                  <div className="border-l border-gold-100 pl-4 text-right dark:border-stone-700">
                    <p className="text-2xl font-semibold tabular-nums text-gold-500 sm:text-3xl">
                      {new Date(nextAppointment.scheduled_at).toLocaleTimeString("pl-PL", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                    <p className="text-xs text-stone-500">{timeUntil(new Date(nextAppointment.scheduled_at), now)}</p>
                  </div>
                </div>
              ) : (
                <p className="relative text-sm text-stone-500">Brak kolejnych wizyt dziś.</p>
              )}
            </section>

            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-3xl bg-white p-4 shadow-sm dark:bg-stone-800">
                <p className="text-xs text-stone-500">💰 Przychód dziś</p>
                <p className="text-xl font-semibold text-stone-900 dark:text-stone-100">{report?.income_pln.toFixed(2) ?? "0.00"} zł</p>
              </div>
              <div className="rounded-3xl bg-white p-4 shadow-sm dark:bg-stone-800">
                <p className="text-xs text-stone-500">📅 Wizyty dziś</p>
                <p className="text-xl font-semibold text-stone-900 dark:text-stone-100">{appointments.length}</p>
                <p className="text-xs text-stone-400">
                  {completedToday} wykonane · {plannedToday} zaplanowane
                </p>
              </div>
              <div className="rounded-3xl bg-white p-4 shadow-sm dark:bg-stone-800">
                <p className="text-xs text-stone-500">🎟️ Karnety w użyciu</p>
                <p className="text-xl font-semibold text-stone-900 dark:text-stone-100">{vouchers.length}</p>
                <p className="text-xs text-stone-400">{activeVoucherTotal.toFixed(2)} zł do wykorzystania</p>
              </div>
              <div className="rounded-3xl bg-white p-4 shadow-sm dark:bg-stone-800">
                <p className="text-xs text-stone-500">🛍️ Niski stan</p>
                <p className={`text-xl font-semibold ${lowStock.length > 0 ? "text-red-500" : "text-stone-900 dark:text-stone-100"}`}>
                  {lowStock.length}
                </p>
                <p className="text-xs text-stone-400">produkty do zamówienia</p>
              </div>
            </div>

            <div className="mb-6 flex flex-wrap gap-2">
              <Link
                href="/clients"
                className="rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-gold-600"
              >
                + Nowa klientka
              </Link>
              <Link
                href="/calendar"
                className="rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-gold-600"
              >
                + Wizyta
              </Link>
              <Link
                href="/income"
                className="rounded-sm border border-stone-200 px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-stone-600 dark:border-stone-700 dark:text-stone-300"
              >
                + Dochód / koszt
              </Link>
              <Link
                href="/clients"
                className="rounded-sm border border-stone-200 px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-stone-600 dark:border-stone-700 dark:text-stone-300"
              >
                ✍️ Podpisz dokument
              </Link>
            </div>

            <section className="mb-6">
              <h2 className="mb-2 text-sm font-medium text-stone-500">Wizyty dziś</h2>
              {appointments.length === 0 ? (
                <p className="text-sm text-stone-400">Brak wizyt zaplanowanych na dziś.</p>
              ) : (
                <div className="space-y-2">
                  {appointments.map((a) => {
                    const status = STATUS_LABEL[a.status] || STATUS_LABEL.scheduled;
                    return (
                      <div
                        key={a.id}
                        className="flex items-center justify-between rounded-sm bg-stone-50 px-4 py-3 text-sm dark:bg-stone-800"
                      >
                        <div>
                          <p className="font-medium text-stone-800 dark:text-stone-200">{a.client_name}</p>
                          <p className="text-stone-500">
                            {new Date(a.scheduled_at).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })} ·{" "}
                            {a.treatment_name}
                          </p>
                        </div>
                        <span className={`rounded-full px-2.5 py-1 text-xs ${status.color}`}>{status.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {lowStock.length > 0 && (
              <section>
                <h2 className="mb-2 text-sm font-medium text-stone-500">🛍️ Produkty na wyczerpaniu</h2>
                <div className="space-y-2">
                  {lowStock.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-sm bg-stone-50 px-4 py-3 text-sm dark:bg-stone-800"
                    >
                      <p className="font-medium text-red-500">{p.name}</p>
                      <span className="text-xs font-semibold text-red-500">zostało {p.quantity} szt.</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

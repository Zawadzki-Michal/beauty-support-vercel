"use client";

import { useEffect, useState } from "react";
import {
  financeApi,
  type BusinessReport,
  type IncomeEntry,
  type Period,
  type Transaction,
} from "@/lib/financeApi";
import { vouchersApi, type VoucherWithClient } from "@/lib/vouchersApi";
import VoucherDetailModal from "@/components/VoucherDetailModal";

const PERIODS: { value: Period; label: string }[] = [
  { value: "today", label: "Dziś" },
  { value: "week", label: "Tydzień" },
  { value: "month", label: "Miesiąc" },
];

function TransactionModal({
  kind,
  onClose,
  onSave,
}: {
  kind: "income" | "expense";
  onClose: () => void;
  onSave: (data: { amount_pln: number; category: string; note: string | null }) => Promise<void>;
}) {
  const isIncome = kind === "income";
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/30 sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-4 shadow-lg dark:bg-stone-900 sm:rounded-3xl sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl italic text-stone-900 dark:text-stone-100">
            {isIncome ? "+ Nowy dochód" : "+ Nowy koszt"}
          </h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
            ✕
          </button>
        </div>
        <div className="space-y-3">
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-stone-500">Kwota (zł)</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
              />
            </div>
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-stone-500">Kategoria</label>
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder={isIncome ? "np. sprzedaż produktu" : "np. materiały"}
                className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">Notatka (opcjonalnie)</label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
            />
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={async () => {
                setSaving(true);
                setError(null);
                try {
                  await onSave({ amount_pln: Number(amount), category, note: note || null });
                } catch (e) {
                  setError((e as Error).message);
                  setSaving(false);
                }
              }}
              disabled={!amount || !category.trim() || saving}
              className="flex-1 rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
            >
              {isIncome ? "Zapisz dochód" : "Zapisz koszt"}
            </button>
            <button
              onClick={onClose}
              className="rounded-sm border border-stone-200 px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-stone-600 dark:border-stone-700 dark:text-stone-300"
            >
              Anuluj
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function FinanceView() {
  const [period, setPeriod] = useState<Period>("month");
  const [report, setReport] = useState<BusinessReport | null>(null);
  const [income, setIncome] = useState<IncomeEntry[]>([]);
  const [expenses, setExpenses] = useState<Transaction[]>([]);
  const [addingExpense, setAddingExpense] = useState(false);
  const [addingIncome, setAddingIncome] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [vouchers, setVouchers] = useState<VoucherWithClient[]>([]);
  const [activeVouchersOnly, setActiveVouchersOnly] = useState(true);
  const [viewingVoucher, setViewingVoucher] = useState<VoucherWithClient | null>(null);

  function refreshVouchers() {
    vouchersApi
      .listAll(activeVouchersOnly)
      .then(setVouchers)
      .catch((e) => setError(e.message));
  }

  function refresh() {
    setLoading(true);
    Promise.allSettled([
      financeApi.getReport(period).then(setReport).catch((e) => setError(e.message)),
      financeApi.getIncomeEntries(period).then(setIncome).catch((e) => setError(e.message)),
      financeApi.listExpenses(period).then(setExpenses).catch((e) => setError(e.message)),
    ]).then(() => setLoading(false));
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  useEffect(() => {
    refreshVouchers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeVouchersOnly]);

  async function removeExpense(id: number) {
    if (!window.confirm("Usunąć ten koszt?")) return;
    await financeApi.deleteExpense(id);
    refresh();
  }

  async function removeIncomeEntry(id: number) {
    if (!window.confirm("Usunąć ten wpis?")) return;
    await financeApi.deleteIncomeEntry(id);
    refresh();
  }

  return (
    <div className="h-full min-h-0 overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-4xl">
        <div className="mb-5 flex gap-2">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              onClick={() => setPeriod(p.value)}
              className={`rounded-sm px-4 py-2 text-sm font-medium ${
                period === p.value ? "bg-gold-500 text-white" : "bg-white text-stone-500 dark:bg-stone-800"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-sm bg-red-50 px-4 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
            {error}
          </div>
        )}

        {loading && !report ? (
          <p className="mb-6 text-sm text-stone-400">Wczytywanie…</p>
        ) : (
          report && (
            <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-3xl bg-white p-4 shadow-sm dark:bg-stone-800">
                <p className="text-xs text-stone-500">💰 Przychód</p>
                <p className="text-xl font-semibold text-stone-900 dark:text-stone-100">
                  {report.income_pln.toFixed(2)} zł
                </p>
                <p className="text-xs text-stone-400">{report.visit_count} wizyt</p>
              </div>
              <div className="rounded-3xl bg-white p-4 shadow-sm dark:bg-stone-800">
                <p className="text-xs text-stone-500">🧾 Koszty</p>
                <p className="text-xl font-semibold text-stone-900 dark:text-stone-100">
                  {report.expenses_pln.toFixed(2)} zł
                </p>
              </div>
              <div className="rounded-3xl bg-white p-4 shadow-sm dark:bg-stone-800">
                <p className="text-xs text-stone-500">📊 Bilans</p>
                <p className={`text-xl font-semibold ${report.net_pln >= 0 ? "text-green-600" : "text-red-500"}`}>
                  {report.net_pln.toFixed(2)} zł
                </p>
              </div>
              <div className="rounded-3xl bg-white p-4 shadow-sm dark:bg-stone-800">
                <p className="text-xs text-stone-500">📅 Nadchodzące</p>
                <p className="text-xl font-semibold text-stone-900 dark:text-stone-100">
                  {report.upcoming_appointments}
                </p>
              </div>
            </div>
          )
        )}

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-500">Przychody</h3>
              <button onClick={() => setAddingIncome(true)} className="text-sm text-gold-500 hover:underline">
                + Dodaj dochód
              </button>
            </div>
            {loading && income.length === 0 ? (
              <p className="text-sm text-stone-400">Wczytywanie…</p>
            ) : income.length === 0 ? (
              <p className="text-sm text-stone-400">Brak przychodów w tym okresie.</p>
            ) : (
              <div className="space-y-2">
                {income.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between rounded-sm bg-white p-3 text-sm shadow-sm dark:bg-stone-800"
                  >
                    <div>
                      <p className="font-medium text-stone-800 dark:text-stone-200">{row.label}</p>
                      {row.sublabel && <p className="text-xs text-stone-500">{row.sublabel}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-green-600">+{row.amount_pln.toFixed(2)} zł</p>
                      {row.source === "manual" && (
                        <button
                          onClick={() => removeIncomeEntry(Number(row.id.replace("manual-", "")))}
                          className="text-stone-300 hover:text-red-500"
                          aria-label="Usuń wpis"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-500">Koszty</h3>
              <button onClick={() => setAddingExpense(true)} className="text-sm text-gold-500 hover:underline">
                + Dodaj koszt
              </button>
            </div>
            {loading && expenses.length === 0 ? (
              <p className="text-sm text-stone-400">Wczytywanie…</p>
            ) : expenses.length === 0 ? (
              <p className="text-sm text-stone-400">Brak zapisanych kosztów w tym okresie.</p>
            ) : (
              <div className="space-y-2">
                {expenses.map((e) => (
                  <div
                    key={e.id}
                    className="flex items-center justify-between rounded-sm bg-white p-3 text-sm shadow-sm dark:bg-stone-800"
                  >
                    <div>
                      <p className="font-medium text-stone-800 dark:text-stone-200">{e.category}</p>
                      {e.note && <p className="text-xs text-stone-500">{e.note}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-red-500">-{e.amount_pln.toFixed(2)} zł</p>
                      <button
                        onClick={() => removeExpense(e.id)}
                        className="text-stone-300 hover:text-red-500"
                        aria-label="Usuń koszt"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-stone-500">🎟️ Vouchery</h3>
            <button
              onClick={() => setActiveVouchersOnly((v) => !v)}
              className="text-sm text-gold-500 hover:underline"
            >
              {activeVouchersOnly ? "Pokaż wszystkie" : "Pokaż tylko aktywne"}
            </button>
          </div>
          {vouchers.length === 0 ? (
            <p className="text-sm text-stone-400">
              {activeVouchersOnly ? "Brak aktywnych voucherów." : "Brak voucherów."}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-3xl bg-white shadow-sm dark:bg-stone-800">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-stone-100 text-xs uppercase tracking-wide text-stone-400 dark:border-stone-700">
                    <th className="px-4 py-3 font-medium">Klientka</th>
                    <th className="px-4 py-3 font-medium">Opis</th>
                    <th className="px-4 py-3 font-medium">Kwota</th>
                    <th className="px-4 py-3 font-medium">Pozostało</th>
                    <th className="px-4 py-3 font-medium">Zakupiono</th>
                  </tr>
                </thead>
                <tbody>
                  {vouchers.map((v) => (
                    <tr
                      key={v.id}
                      onClick={() => setViewingVoucher(v)}
                      className="cursor-pointer border-b border-stone-50 last:border-0 hover:bg-stone-50 dark:border-stone-700/50 dark:hover:bg-stone-700/40"
                    >
                      <td className="px-4 py-2.5 font-medium text-stone-800 dark:text-stone-200">{v.client_name}</td>
                      <td className="px-4 py-2.5 text-stone-600 dark:text-stone-300">{v.description}</td>
                      <td className="px-4 py-2.5 text-stone-600 dark:text-stone-300">{v.amount_total_pln.toFixed(2)} zł</td>
                      <td
                        className={`px-4 py-2.5 font-medium ${v.amount_remaining_pln > 0 ? "text-gold-600 dark:text-gold-400" : "text-stone-400"}`}
                      >
                        {v.amount_remaining_pln.toFixed(2)} zł
                      </td>
                      <td className="px-4 py-2.5 text-stone-500">
                        {new Date(v.purchased_at).toLocaleDateString("pl-PL", { dateStyle: "medium" })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {addingIncome && (
        <TransactionModal
          kind="income"
          onClose={() => setAddingIncome(false)}
          onSave={async (data) => {
            await financeApi.createIncomeEntry(data);
            setAddingIncome(false);
            refresh();
          }}
        />
      )}
      {addingExpense && (
        <TransactionModal
          kind="expense"
          onClose={() => setAddingExpense(false)}
          onSave={async (data) => {
            await financeApi.createExpense(data);
            setAddingExpense(false);
            refresh();
          }}
        />
      )}
      {viewingVoucher && (
        <VoucherDetailModal
          voucher={viewingVoucher}
          onClose={() => setViewingVoucher(null)}
          onChanged={refreshVouchers}
        />
      )}
    </div>
  );
}

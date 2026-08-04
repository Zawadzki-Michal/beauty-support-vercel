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
import { productsApi, type Product, type ProductReport, type ProductSaleWithClient } from "@/lib/productsApi";
import { clientsApi, type Client } from "@/lib/clientsApi";
import { utcToWarsawParts } from "@/lib/warsawTime";

function todayWarsawIso(): string {
  const p = utcToWarsawParts(new Date());
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

const PERIODS: { value: Period; label: string }[] = [
  { value: "today", label: "Dziś" },
  { value: "week", label: "Tydzień" },
  { value: "month", label: "Miesiąc" },
];

function TransactionModal({
  kind,
  initial,
  onClose,
  onSave,
}: {
  kind: "income" | "expense";
  initial?: { amount_pln: number; category: string; note: string | null; ts: string };
  onClose: () => void;
  onSave: (data: { amount_pln: number; category: string; note: string | null; ts: string }) => Promise<void>;
}) {
  const isIncome = kind === "income";
  const isEdit = !!initial;
  const [amount, setAmount] = useState(initial ? String(initial.amount_pln) : "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [date, setDate] = useState(initial ? initial.ts.slice(0, 10) : todayWarsawIso());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/30 sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-4 shadow-lg dark:bg-stone-900 sm:rounded-3xl sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl italic text-stone-900 dark:text-stone-100">
            {isEdit ? (isIncome ? "Edytuj dochód" : "Edytuj koszt") : isIncome ? "+ Nowy dochód" : "+ Nowy koszt"}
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
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-stone-500">Data</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
              />
            </div>
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-stone-500">Notatka (opcjonalnie)</label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
              />
            </div>
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={async () => {
                setSaving(true);
                setError(null);
                try {
                  await onSave({ amount_pln: Number(amount), category, note: note || null, ts: date });
                } catch (e) {
                  setError((e as Error).message);
                  setSaving(false);
                }
              }}
              disabled={!amount || !category.trim() || !date || saving}
              className="flex-1 rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
            >
              {saving ? "Zapisywanie…" : isEdit ? "Zapisz zmiany" : isIncome ? "Zapisz dochód" : "Zapisz koszt"}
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

function VoucherFormModal({
  clients,
  onClose,
  onSave,
}: {
  clients: Client[];
  onClose: () => void;
  onSave: (clientId: number, description: string, amountTotalPln: number) => Promise<void>;
}) {
  const [clientId, setClientId] = useState<number | "">(clients[0]?.id ?? "");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/30 sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-4 shadow-lg dark:bg-stone-900 sm:rounded-3xl sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl italic text-stone-900 dark:text-stone-100">🎟️ Nowy voucher</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
            ✕
          </button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">Klientka</label>
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value ? Number(e.target.value) : "")}
              className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">Opis</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="np. Pakiet 5 zabiegów NANOFRAX"
              className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">Kwota (zł)</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
            />
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={async () => {
                if (!clientId) return;
                setSaving(true);
                setError(null);
                try {
                  await onSave(clientId, description.trim(), Number(amount));
                } catch (e) {
                  setError((e as Error).message);
                  setSaving(false);
                }
              }}
              disabled={!clientId || !description.trim() || !amount || saving}
              className="flex-1 rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
            >
              {saving ? "Zapisywanie…" : "Zapisz voucher"}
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

function ProductFormModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (input: {
    name: string;
    cost_pln: number;
    price_pln: number;
    quantity: number;
    low_stock_threshold: number;
  }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [cost, setCost] = useState("");
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState("");
  const [threshold, setThreshold] = useState("2");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/30 sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-4 shadow-lg dark:bg-stone-900 sm:rounded-3xl sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl italic text-stone-900 dark:text-stone-100">🛍️ Nowy produkt</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
            ✕
          </button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">Nazwa</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="np. Szampon"
              className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
            />
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-stone-500">Koszt zakupu (zł/szt.)</label>
              <input
                type="number"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="Koszt (zł/szt.)"
                className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
              />
            </div>
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-stone-500">Cena sprzedaży (zł/szt.)</label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Cena (zł/szt.)"
                className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
              />
            </div>
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-stone-500">Ilość na start</label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="Ilość na start"
                className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
              />
            </div>
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-stone-500">Próg niskiego stanu</label>
              <input
                type="number"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                placeholder="Próg niskiego stanu"
                className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
              />
            </div>
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={async () => {
                setSaving(true);
                setError(null);
                try {
                  await onSave({
                    name: name.trim(),
                    cost_pln: Number(cost),
                    price_pln: Number(price),
                    quantity: Number(quantity || 0),
                    low_stock_threshold: Number(threshold || 2),
                  });
                } catch (e) {
                  setError((e as Error).message);
                  setSaving(false);
                }
              }}
              disabled={!name.trim() || !cost || !price || saving}
              className="flex-1 rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
            >
              Zapisz produkt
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

function ProductDetailModal({
  product,
  clients,
  onClose,
  onChanged,
}: {
  product: Product;
  clients: Client[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [current, setCurrent] = useState(product);
  const [sales, setSales] = useState<ProductSaleWithClient[] | null>(null);
  const [restockAmount, setRestockAmount] = useState("");
  const [sellClientId, setSellClientId] = useState<number | "">("");
  const [sellQuantity, setSellQuantity] = useState("1");
  const [sellPrice, setSellPrice] = useState(String(product.price_pln));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function loadSales() {
    productsApi.salesForProduct(current.id).then(setSales).catch((e) => setError(e.message));
  }

  useEffect(() => {
    loadSales();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.id]);

  async function restock() {
    setSaving(true);
    setError(null);
    try {
      const updated = await productsApi.update(current.id, { restock_quantity: Number(restockAmount) });
      setCurrent(updated);
      setRestockAmount("");
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    }
    setSaving(false);
  }

  async function sell() {
    setSaving(true);
    setError(null);
    try {
      await productsApi.sell(current.id, {
        client_id: sellClientId || undefined,
        quantity: Number(sellQuantity),
        price_charged_pln: Number(sellPrice),
      });
      setCurrent((c) => ({ ...c, quantity: c.quantity - Number(sellQuantity) }));
      setSellQuantity("1");
      loadSales();
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    }
    setSaving(false);
  }

  const lowStock = current.quantity <= current.low_stock_threshold;

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/30 sm:items-center">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-4 shadow-lg dark:bg-stone-900 sm:rounded-3xl sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl italic text-stone-900 dark:text-stone-100">🛍️ {current.name}</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
            ✕
          </button>
        </div>
        <p className="mb-4 text-sm text-stone-500">
          Cena {current.price_pln.toFixed(2)} zł · Koszt {current.cost_pln.toFixed(2)} zł ·{" "}
          <span className={lowStock ? "font-medium text-amber-600 dark:text-amber-400" : ""}>
            {current.quantity} szt. na stanie{lowStock && " ⚠️"}
          </span>
        </p>

        <div className="mb-4 rounded-sm bg-stone-50 p-3 dark:bg-stone-800">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-500">Dostawa (uzupełnij stan)</p>
          <div className="flex gap-2">
            <input
              type="number"
              value={restockAmount}
              onChange={(e) => setRestockAmount(e.target.value)}
              placeholder="Ilość dostawy"
              className="w-full rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
            <button
              onClick={restock}
              disabled={!restockAmount || Number(restockAmount) <= 0 || saving}
              className="shrink-0 rounded-sm border border-stone-300 px-4 py-2 text-xs font-medium uppercase tracking-wide text-stone-600 disabled:opacity-40 dark:border-stone-700 dark:text-stone-300"
            >
              Dodaj
            </button>
          </div>
        </div>

        <div className="mb-4 rounded-sm bg-gold-50 p-3 dark:bg-gold-500/10">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gold-600 dark:text-gold-400">Sprzedaj</p>
          <select
            value={sellClientId}
            onChange={(e) => setSellClientId(e.target.value ? Number(e.target.value) : "")}
            className="mb-2 w-full rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
          >
            <option value="">— bez klientki —</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              type="number"
              value={sellQuantity}
              onChange={(e) => setSellQuantity(e.target.value)}
              placeholder="Ilość"
              className="w-full rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
            <input
              type="number"
              value={sellPrice}
              onChange={(e) => setSellPrice(e.target.value)}
              placeholder="Cena (zł/szt.)"
              className="w-full rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
            <button
              onClick={sell}
              disabled={
                !sellQuantity ||
                Number(sellQuantity) <= 0 ||
                Number(sellQuantity) > current.quantity ||
                !sellPrice ||
                saving
              }
              className="shrink-0 rounded-sm bg-gold-500 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
            >
              Sprzedaj
            </button>
          </div>
        </div>

        {error && <p className="mb-3 text-sm text-red-500">{error}</p>}

        <h3 className="mb-2 text-sm font-medium text-stone-500">Historia sprzedaży</h3>
        {sales === null ? (
          <p className="mb-4 text-sm text-stone-400">Wczytywanie…</p>
        ) : sales.length === 0 ? (
          <p className="mb-4 text-sm text-stone-400">Brak sprzedaży.</p>
        ) : (
          <div className="mb-4 max-h-40 space-y-1.5 overflow-y-auto">
            {sales.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-sm bg-stone-50 px-3 py-2 text-sm dark:bg-stone-800"
              >
                <div>
                  <p className="text-stone-700 dark:text-stone-300">
                    {s.client_name ?? "Bez klientki"} · {s.quantity} szt.
                  </p>
                  <p className="text-xs text-stone-400">
                    {new Date(s.sold_at).toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </div>
                <p className="font-medium text-green-600">+{(s.price_charged_pln * s.quantity).toFixed(2)} zł</p>
              </div>
            ))}
          </div>
        )}

        <button
          onClick={async () => {
            if (!window.confirm(`Usunąć produkt "${current.name}"?`)) return;
            await productsApi.remove(current.id);
            onChanged();
            onClose();
          }}
          className="mb-2 w-full text-sm text-red-500 hover:underline"
        >
          Usuń produkt
        </button>
        <button
          onClick={onClose}
          className="w-full rounded-sm border border-stone-200 px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-stone-600 dark:border-stone-700 dark:text-stone-300"
        >
          Zamknij
        </button>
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
  const [products, setProducts] = useState<Product[]>([]);
  const [productReport, setProductReport] = useState<ProductReport | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [addingProduct, setAddingProduct] = useState(false);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [editingIncomeRow, setEditingIncomeRow] = useState<IncomeEntry | null>(null);
  const [editingExpense, setEditingExpense] = useState<Transaction | null>(null);
  const [addingVoucher, setAddingVoucher] = useState(false);

  function refreshVouchers() {
    vouchersApi
      .listAll(activeVouchersOnly)
      .then(setVouchers)
      .catch((e) => setError(e.message));
  }

  function refreshProducts() {
    productsApi.list().then(setProducts).catch((e) => setError(e.message));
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

  useEffect(() => {
    refreshProducts();
    clientsApi.list().then(setClients).catch(() => {});
  }, []);

  useEffect(() => {
    productsApi
      .report(period)
      .then(setProductReport)
      .catch((e) => setError(e.message));
  }, [period]);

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
                      <p className="text-xs text-stone-400">
                        {new Date(row.date).toLocaleDateString("pl-PL", { dateStyle: "medium" })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-green-600">+{row.amount_pln.toFixed(2)} zł</p>
                      {row.source === "manual" && (
                        <>
                          <button
                            onClick={() => setEditingIncomeRow(row)}
                            className="text-stone-300 hover:text-gold-500"
                            aria-label="Edytuj wpis"
                          >
                            ✎
                          </button>
                          <button
                            onClick={() => removeIncomeEntry(Number(row.id.replace("manual-", "")))}
                            className="text-stone-300 hover:text-red-500"
                            aria-label="Usuń wpis"
                          >
                            ✕
                          </button>
                        </>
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
                      <p className="text-xs text-stone-400">
                        {new Date(e.ts).toLocaleDateString("pl-PL", { dateStyle: "medium" })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-red-500">-{e.amount_pln.toFixed(2)} zł</p>
                      <button
                        onClick={() => setEditingExpense(e)}
                        className="text-stone-300 hover:text-gold-500"
                        aria-label="Edytuj koszt"
                      >
                        ✎
                      </button>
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
            <div className="flex items-center gap-3">
              <button onClick={() => setAddingVoucher(true)} className="text-sm text-gold-500 hover:underline">
                + Nowy voucher
              </button>
              <button
                onClick={() => setActiveVouchersOnly((v) => !v)}
                className="text-sm text-gold-500 hover:underline"
              >
                {activeVouchersOnly ? "Pokaż wszystkie" : "Pokaż tylko aktywne"}
              </button>
            </div>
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

        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-stone-500">🛍️ Produkty</h3>
            <button onClick={() => setAddingProduct(true)} className="text-sm text-gold-500 hover:underline">
              + Nowy produkt
            </button>
          </div>

          {productReport && (
            <div className="mb-3 grid grid-cols-3 gap-3">
              <div className="rounded-3xl bg-white p-4 shadow-sm dark:bg-stone-800">
                <p className="text-xs text-stone-500">Sprzedaż</p>
                <p className="text-lg font-semibold text-stone-900 dark:text-stone-100">
                  {productReport.revenue_pln.toFixed(2)} zł
                </p>
              </div>
              <div className="rounded-3xl bg-white p-4 shadow-sm dark:bg-stone-800">
                <p className="text-xs text-stone-500">Zysk</p>
                <p className="text-lg font-semibold text-green-600">{productReport.profit_pln.toFixed(2)} zł</p>
              </div>
              <div className="rounded-3xl bg-white p-4 shadow-sm dark:bg-stone-800">
                <p className="text-xs text-stone-500">Sprzedanych szt.</p>
                <p className="text-lg font-semibold text-stone-900 dark:text-stone-100">{productReport.units_sold}</p>
              </div>
            </div>
          )}

          {(() => {
            const lowStock = products.filter((p) => p.active && p.quantity <= p.low_stock_threshold);
            return (
              lowStock.length > 0 && (
                <div className="mb-3 rounded-sm bg-amber-50 px-4 py-2.5 text-sm text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                  ⚠️ Niski stan: {lowStock.map((p) => `${p.name} (${p.quantity} szt.)`).join(", ")}
                </div>
              )
            );
          })()}

          {products.length === 0 ? (
            <p className="text-sm text-stone-400">Brak produktów.</p>
          ) : (
            <div className="overflow-x-auto rounded-3xl bg-white shadow-sm dark:bg-stone-800">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-stone-100 text-xs uppercase tracking-wide text-stone-400 dark:border-stone-700">
                    <th className="px-4 py-3 font-medium">Nazwa</th>
                    <th className="px-4 py-3 font-medium">Cena</th>
                    <th className="px-4 py-3 font-medium">Koszt</th>
                    <th className="px-4 py-3 font-medium">Ilość</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => {
                    const lowStock = p.quantity <= p.low_stock_threshold;
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setViewingProduct(p)}
                        className="cursor-pointer border-b border-stone-50 last:border-0 hover:bg-stone-50 dark:border-stone-700/50 dark:hover:bg-stone-700/40"
                      >
                        <td className="px-4 py-2.5 font-medium text-stone-800 dark:text-stone-200">
                          {p.name}
                          {!p.active && <span className="ml-1.5 text-xs text-stone-400">(nieaktywny)</span>}
                        </td>
                        <td className="px-4 py-2.5 text-stone-600 dark:text-stone-300">{p.price_pln.toFixed(2)} zł</td>
                        <td className="px-4 py-2.5 text-stone-600 dark:text-stone-300">{p.cost_pln.toFixed(2)} zł</td>
                        <td
                          className={`px-4 py-2.5 font-medium ${lowStock ? "text-amber-600 dark:text-amber-400" : "text-stone-800 dark:text-stone-200"}`}
                        >
                          {p.quantity} szt.{lowStock && " ⚠️"}
                        </td>
                      </tr>
                    );
                  })}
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
      {editingIncomeRow && (
        <TransactionModal
          kind="income"
          initial={{
            amount_pln: editingIncomeRow.amount_pln,
            category: editingIncomeRow.label,
            note: editingIncomeRow.sublabel,
            ts: editingIncomeRow.date,
          }}
          onClose={() => setEditingIncomeRow(null)}
          onSave={async (data) => {
            await financeApi.updateIncomeEntry(Number(editingIncomeRow.id.replace("manual-", "")), data);
            setEditingIncomeRow(null);
            refresh();
          }}
        />
      )}
      {editingExpense && (
        <TransactionModal
          kind="expense"
          initial={{
            amount_pln: editingExpense.amount_pln,
            category: editingExpense.category,
            note: editingExpense.note,
            ts: editingExpense.ts,
          }}
          onClose={() => setEditingExpense(null)}
          onSave={async (data) => {
            await financeApi.updateExpense(editingExpense.id, data);
            setEditingExpense(null);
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
      {addingVoucher && (
        <VoucherFormModal
          clients={clients}
          onClose={() => setAddingVoucher(false)}
          onSave={async (clientId, description, amountTotalPln) => {
            await vouchersApi.create(clientId, description, amountTotalPln);
            setAddingVoucher(false);
            refreshVouchers();
          }}
        />
      )}
      {addingProduct && (
        <ProductFormModal
          onClose={() => setAddingProduct(false)}
          onSave={async (input) => {
            await productsApi.create(input);
            setAddingProduct(false);
            refreshProducts();
          }}
        />
      )}
      {viewingProduct && (
        <ProductDetailModal
          product={viewingProduct}
          clients={clients}
          onClose={() => setViewingProduct(null)}
          onChanged={refreshProducts}
        />
      )}
    </div>
  );
}

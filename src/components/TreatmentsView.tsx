"use client";

import { useEffect, useState } from "react";
import { treatmentTypesApi, type TreatmentType } from "@/lib/calendarApi";

const emptyForm = { name: "", price_pln: "", duration_minutes: "" };

export default function TreatmentsView() {
  const [treatments, setTreatments] = useState<TreatmentType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState(emptyForm);

  function refresh() {
    treatmentTypesApi.list().then(setTreatments).catch((e) => setError(e.message));
  }

  useEffect(refresh, []);

  async function submitNew() {
    try {
      await treatmentTypesApi.create({
        name: form.name,
        price_pln: Number(form.price_pln),
        duration_minutes: Number(form.duration_minutes),
      });
      setForm(emptyForm);
      setAdding(false);
      refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function startEdit(t: TreatmentType) {
    setEditingId(t.id);
    setEditForm({ name: t.name, price_pln: String(t.price_pln), duration_minutes: String(t.duration_minutes) });
  }

  async function submitEdit(id: number) {
    try {
      await treatmentTypesApi.update(id, {
        name: editForm.name,
        price_pln: Number(editForm.price_pln),
        duration_minutes: Number(editForm.duration_minutes),
      });
      setEditingId(null);
      refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function remove(id: number, name: string) {
    if (!window.confirm(`Usunąć zabieg "${name}" z cennika?`)) return;
    try {
      await treatmentTypesApi.remove(id);
      refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-6">
      <h1 className="mb-1 text-lg font-semibold text-stone-900 dark:text-stone-100">🛠️ Narzędzia</h1>
      <p className="mb-4 text-sm text-stone-500">
        Cennik zabiegów. Reszta narzędzi (szablony SMS, status telefonu, import z kalendarza, biblioteka
        dokumentów) trafi tu w kolejnych fazach — patrz ROADMAP.md.
      </p>

      {error && (
        <div className="mb-4 rounded-2xl bg-red-50 px-4 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="mb-4 space-y-2">
        {treatments.map((t) =>
          editingId === t.id ? (
            <div
              key={t.id}
              className="space-y-2 rounded-2xl border border-rose-200 bg-white p-3 dark:border-stone-700 dark:bg-stone-900"
            >
              <input
                value={editForm.name}
                onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Nazwa"
                className="w-full rounded-2xl border border-rose-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  value={editForm.price_pln}
                  onChange={(e) => setEditForm((f) => ({ ...f, price_pln: e.target.value }))}
                  placeholder="Cena (zł)"
                  className="w-1/2 rounded-2xl border border-rose-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                />
                <input
                  type="number"
                  value={editForm.duration_minutes}
                  onChange={(e) => setEditForm((f) => ({ ...f, duration_minutes: e.target.value }))}
                  placeholder="Czas (min)"
                  className="w-1/2 rounded-2xl border border-rose-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => submitEdit(t.id)}
                  className="flex-1 rounded-2xl bg-rose-500 px-3 py-2 text-sm font-medium text-white"
                >
                  Zapisz
                </button>
                <button
                  onClick={() => setEditingId(null)}
                  className="rounded-2xl border border-stone-200 px-3 py-2 text-sm text-stone-600 dark:border-stone-700 dark:text-stone-300"
                >
                  Anuluj
                </button>
              </div>
            </div>
          ) : (
            <div
              key={t.id}
              className="flex items-center justify-between rounded-2xl bg-stone-50 px-4 py-3 text-sm dark:bg-stone-800"
            >
              <div>
                <p className="font-medium text-stone-800 dark:text-stone-200">{t.name}</p>
                <p className="text-xs text-stone-500">
                  {t.price_pln} zł · {t.duration_minutes} min
                </p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => startEdit(t)} className="text-xs text-rose-500 hover:underline">
                  Edytuj
                </button>
                <button onClick={() => remove(t.id, t.name)} className="text-xs text-red-500 hover:underline">
                  Usuń
                </button>
              </div>
            </div>
          )
        )}
        {treatments.length === 0 && !adding && <p className="text-sm text-stone-400">Brak zabiegów w cenniku.</p>}
      </div>

      {adding ? (
        <div className="space-y-2 rounded-2xl border border-rose-200 bg-white p-3 dark:border-stone-700 dark:bg-stone-900">
          <input
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Nazwa zabiegu"
            className="w-full rounded-2xl border border-rose-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
          />
          <div className="flex gap-2">
            <input
              type="number"
              value={form.price_pln}
              onChange={(e) => setForm((f) => ({ ...f, price_pln: e.target.value }))}
              placeholder="Cena (zł)"
              className="w-1/2 rounded-2xl border border-rose-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
            <input
              type="number"
              value={form.duration_minutes}
              onChange={(e) => setForm((f) => ({ ...f, duration_minutes: e.target.value }))}
              placeholder="Czas (min)"
              className="w-1/2 rounded-2xl border border-rose-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={submitNew}
              disabled={!form.name.trim() || !form.price_pln || !form.duration_minutes}
              className="flex-1 rounded-2xl bg-rose-500 px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
            >
              Dodaj
            </button>
            <button
              onClick={() => {
                setAdding(false);
                setForm(emptyForm);
              }}
              className="rounded-2xl border border-stone-200 px-3 py-2 text-sm text-stone-600 dark:border-stone-700 dark:text-stone-300"
            >
              Anuluj
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="w-full rounded-2xl bg-rose-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-rose-600"
        >
          + Nowy zabieg
        </button>
      )}
    </div>
  );
}

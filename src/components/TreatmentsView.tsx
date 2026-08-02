"use client";

import { useEffect, useRef, useState } from "react";
import { treatmentTypesApi, calendarImportApi, type TreatmentType, type CalendarHistoryEntry } from "@/lib/calendarApi";
import { documentsApi, type DocumentTemplate } from "@/lib/documentsApi";

const emptyForm = { name: "", price_pln: "", duration_minutes: "" };

function UploadTemplateForm({ onSaved }: { onSaved: () => void }) {
  const [name, setName] = useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const file = fileRef.current?.files?.[0];
    if (!name.trim() || !file) return;
    setSaving(true);
    setError(null);
    try {
      await documentsApi.uploadTemplate(name.trim(), file);
      setName("");
      if (fileRef.current) fileRef.current.value = "";
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    }
    setSaving(false);
  }

  return (
    <div className="space-y-3 rounded-3xl border border-rose-200 bg-white p-4 shadow-sm dark:border-stone-700 dark:bg-stone-900">
      <div>
        <label className="mb-1 block text-xs font-medium text-stone-500">Nazwa dokumentu</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="np. Zgoda na zabieg, Ankieta zdrowotna"
          className="w-full rounded-2xl border border-rose-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-stone-500">Plik PDF</label>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf"
          className="w-full text-sm text-stone-600 dark:text-stone-300"
        />
      </div>
      {error && (
        <div className="rounded-2xl bg-red-50 px-4 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
          {error}
        </div>
      )}
      <button
        onClick={submit}
        disabled={saving || !name.trim()}
        className="w-full rounded-2xl bg-rose-500 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-40"
      >
        {saving ? "Zapisywanie…" : "+ Dodaj dokument"}
      </button>
    </div>
  );
}

function CalendarImportSection() {
  const [importingUpcoming, setImportingUpcoming] = useState(false);
  const [importingHistory, setImportingHistory] = useState(false);
  const [upcomingResult, setUpcomingResult] = useState<string | null>(null);
  const [historyResult, setHistoryResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CalendarHistoryEntry[]>([]);
  const [searching, setSearching] = useState(false);

  async function importUpcoming() {
    setImportingUpcoming(true);
    setError(null);
    setUpcomingResult(null);
    try {
      const res = await calendarImportApi.importUpcoming(30);
      if (!res.ok) setError(res.detail || "Nie udało się zaimportować wydarzeń.");
      else
        setUpcomingResult(
          `Zaimportowano ${res.imported} z ${res.total_fetched} (dopasowano klientkę: ${res.matched_client}, placeholder: ${res.placeholder_client})`
        );
    } catch (e) {
      setError((e as Error).message);
    }
    setImportingUpcoming(false);
  }

  async function importHistory() {
    setImportingHistory(true);
    setError(null);
    setHistoryResult(null);
    try {
      const res = await calendarImportApi.importHistory(6);
      if (!res.ok) setError(res.detail || "Nie udało się zaimportować historii.");
      else setHistoryResult(`Zaimportowano ${res.imported} z ${res.total_fetched} (ostatnie 6 miesięcy)`);
    } catch (e) {
      setError((e as Error).message);
    }
    setImportingHistory(false);
  }

  async function search(q: string) {
    setQuery(q);
    if (!q.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      setSearchResults(await calendarImportApi.searchHistory(q));
    } catch {
      // best-effort search - leave previous results on failure
    }
    setSearching(false);
  }

  return (
    <div className="space-y-3 rounded-3xl border border-rose-200 bg-white p-4 shadow-sm dark:border-stone-700 dark:bg-stone-900">
      <h3 className="text-sm font-medium text-stone-500">📅 Import z Google Calendar</h3>
      <p className="text-xs text-stone-400">
        Wydarzenia wpisane bezpośrednio w kalendarzu (nie przez tę appkę) można zaimportować jako wizyty albo tylko
        jako przeszukiwalną historię.
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={importUpcoming}
          disabled={importingUpcoming}
          className="rounded-2xl bg-rose-500 px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          {importingUpcoming ? "Importowanie…" : "Importuj nadchodzące (30 dni) jako wizyty"}
        </button>
        <button
          onClick={importHistory}
          disabled={importingHistory}
          className="rounded-2xl border border-stone-200 px-3 py-2 text-sm text-stone-600 disabled:opacity-40 dark:border-stone-700 dark:text-stone-300"
        >
          {importingHistory ? "Importowanie…" : "Zaimportuj historię (6 mies.) do wyszukiwarki"}
        </button>
      </div>

      {upcomingResult && <p className="text-xs text-green-600 dark:text-green-400">{upcomingResult}</p>}
      {historyResult && <p className="text-xs text-green-600 dark:text-green-400">{historyResult}</p>}
      {error && <p className="text-xs text-red-500">{error}</p>}

      <div>
        <input
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="🔍 Szukaj w zaimportowanej historii kalendarza…"
          className="w-full rounded-2xl border border-rose-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
        />
        {searching && <p className="mt-1 text-xs text-stone-400">Szukanie…</p>}
        {searchResults.length > 0 && (
          <div className="mt-2 space-y-1">
            {searchResults.map((r) => (
              <div key={r.id} className="rounded-2xl bg-stone-50 px-3 py-2 text-sm dark:bg-stone-800">
                <p className="font-medium text-stone-800 dark:text-stone-200">{r.summary}</p>
                <p className="text-xs text-stone-500">
                  {new Date(r.start_at).toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" })}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function DocumentTemplatesSection() {
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  function refresh() {
    setLoading(true);
    documentsApi
      .listTemplates()
      .then(setTemplates)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, []);

  async function remove(id: number, name: string) {
    if (!window.confirm(`Usunąć dokument "${name}"? Wcześniej podpisane egzemplarze u klientek zostaną.`)) return;
    try {
      await documentsApi.removeTemplate(id);
      refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <section className="mt-8">
      <h2 className="mb-1 text-base font-semibold text-stone-900 dark:text-stone-100">📄 Dokumenty</h2>
      <p className="mb-4 text-sm text-stone-500">
        Wzory dokumentów (zgody, ankiety) do podpisania przez klientki. Podpis zbierzesz w zakładce Klientki,
        przy wybranej klientce.
      </p>

      <div className="mb-4 max-w-md">
        <UploadTemplateForm onSaved={refresh} />
      </div>

      {error && (
        <div className="mb-4 rounded-2xl bg-red-50 px-4 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="max-w-md space-y-2">
        {loading && templates.length === 0 && <p className="text-sm text-stone-400">Wczytywanie…</p>}
        {!loading && templates.length === 0 && (
          <p className="text-sm text-stone-400">Brak dodanych dokumentów.</p>
        )}
        {templates.map((t) => (
          <div
            key={t.id}
            className="flex items-center justify-between rounded-2xl bg-white p-3 text-sm shadow-sm dark:bg-stone-800"
          >
            <a
              href={documentsApi.templateFileUrl(t.id)}
              target="_blank"
              rel="noreferrer"
              className="min-w-0 flex-1 truncate font-medium text-stone-800 hover:text-rose-500 dark:text-stone-200"
            >
              📄 {t.name}
            </a>
            <button onClick={() => remove(t.id, t.name)} className="ml-2 shrink-0 text-xs text-red-500 hover:underline">
              Usuń
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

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
        Cennik zabiegów. Reszta narzędzi (szablony SMS, status telefonu, import z kalendarza) trafi tu w
        kolejnych fazach — patrz ROADMAP.md.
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

      <CalendarImportSection />
      <DocumentTemplatesSection />
    </div>
  );
}

"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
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
    <div className="space-y-3 rounded-3xl border border-gold-200 bg-white p-4 shadow-sm dark:border-stone-700 dark:bg-stone-900">
      <div>
        <label className="mb-1 block text-xs font-medium text-stone-500">Nazwa dokumentu</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="np. Zgoda na zabieg, Ankieta zdrowotna"
          className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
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
        <div className="rounded-sm bg-red-50 px-4 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
          {error}
        </div>
      )}
      <button
        onClick={submit}
        disabled={saving || !name.trim()}
        className="w-full rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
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
    <div className="space-y-3 rounded-3xl border border-gold-200 bg-white p-4 shadow-sm dark:border-stone-700 dark:bg-stone-900">
      <h3 className="text-sm font-medium text-stone-500">📅 Import z Google Calendar</h3>
      <p className="text-xs text-stone-400">
        Wydarzenia wpisane bezpośrednio w kalendarzu (nie przez tę appkę) można zaimportować jako wizyty albo tylko
        jako przeszukiwalną historię.
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={importUpcoming}
          disabled={importingUpcoming}
          className="rounded-sm bg-gold-500 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
        >
          {importingUpcoming ? "Importowanie…" : "Importuj nadchodzące (30 dni) jako wizyty"}
        </button>
        <button
          onClick={importHistory}
          disabled={importingHistory}
          className="rounded-sm border border-stone-200 px-3 py-2 text-xs font-medium uppercase tracking-wide text-stone-600 disabled:opacity-40 dark:border-stone-700 dark:text-stone-300"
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
          className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
        />
        {searching && <p className="mt-1 text-xs text-stone-400">Szukanie…</p>}
        {searchResults.length > 0 && (
          <div className="mt-2 space-y-1">
            {searchResults.map((r) => (
              <div key={r.id} className="rounded-sm bg-stone-50 px-3 py-2 text-sm dark:bg-stone-800">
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
        <div className="mb-4 rounded-sm bg-red-50 px-4 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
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
            className="flex items-center justify-between rounded-sm bg-white p-3 text-sm shadow-sm dark:bg-stone-800"
          >
            <a
              href={documentsApi.templateFileUrl(t.id)}
              target="_blank"
              rel="noreferrer"
              className="min-w-0 flex-1 truncate font-medium text-stone-800 hover:text-gold-500 dark:text-stone-200"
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

// Groups by the treatment's first word ("NANOFRAX mikroigłowa..." and
// "NANOFRAX nanoigłowa..." both land under "NANOFRAX") - a flat 60+-item
// list is hard to scan, and most of this catalog's names already share a
// family prefix, so this needs no manual categorization to stay useful.
function groupKey(name: string): string {
  return name.split(" ")[0];
}

function TreatmentGroup({
  groupName,
  items,
  expanded,
  onToggle,
  editingId,
  editForm,
  setEditForm,
  startEdit,
  submitEdit,
  cancelEdit,
  remove,
}: {
  groupName: string;
  items: TreatmentType[];
  expanded: boolean;
  onToggle: () => void;
  editingId: number | null;
  editForm: typeof emptyForm;
  setEditForm: Dispatch<SetStateAction<typeof emptyForm>>;
  startEdit: (t: TreatmentType) => void;
  submitEdit: (id: number) => void;
  cancelEdit: () => void;
  remove: (id: number, name: string) => void;
}) {
  return (
    <div className="overflow-hidden rounded-sm border border-gold-100 dark:border-stone-800">
      <button
        onClick={onToggle}
        className="flex w-full items-center justify-between bg-gold-50/60 px-4 py-2.5 text-left text-sm font-medium text-stone-700 hover:bg-gold-50 dark:bg-stone-800/60 dark:text-stone-200 dark:hover:bg-stone-800"
      >
        <span>
          {groupName} <span className="text-xs font-normal text-stone-400">({items.length})</span>
        </span>
        <span className={`text-xs transition-transform ${expanded ? "rotate-180" : ""}`}>▾</span>
      </button>
      {expanded && (
        <div className="space-y-2 bg-white p-2 dark:bg-stone-900">
          {items.map((t) =>
            editingId === t.id ? (
              <div
                key={t.id}
                className="space-y-2 rounded-sm border border-gold-200 bg-white p-3 dark:border-stone-700 dark:bg-stone-900"
              >
                <input
                  value={editForm.name}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Nazwa"
                  className="w-full rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={editForm.price_pln}
                    onChange={(e) => setEditForm((f) => ({ ...f, price_pln: e.target.value }))}
                    placeholder="Cena (zł)"
                    className="w-1/2 rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                  />
                  <input
                    type="number"
                    value={editForm.duration_minutes}
                    onChange={(e) => setEditForm((f) => ({ ...f, duration_minutes: e.target.value }))}
                    placeholder="Czas (min)"
                    className="w-1/2 rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => submitEdit(t.id)}
                    className="flex-1 rounded-sm bg-gold-500 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-white"
                  >
                    Zapisz
                  </button>
                  <button
                    onClick={cancelEdit}
                    className="rounded-sm border border-stone-200 px-3 py-2 text-xs font-medium uppercase tracking-wide text-stone-600 dark:border-stone-700 dark:text-stone-300"
                  >
                    Anuluj
                  </button>
                </div>
              </div>
            ) : (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-sm bg-stone-50 px-4 py-3 text-sm dark:bg-stone-800"
              >
                <div>
                  <p className="font-medium text-stone-800 dark:text-stone-200">{t.name}</p>
                  <p className="text-xs text-stone-500">
                    {t.price_pln} zł · {t.duration_minutes} min
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => startEdit(t)} className="text-xs text-gold-500 hover:underline">
                    Edytuj
                  </button>
                  <button onClick={() => remove(t.id, t.name)} className="text-xs text-red-500 hover:underline">
                    Usuń
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

export default function TreatmentsView() {
  const [treatments, setTreatments] = useState<TreatmentType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState(emptyForm);
  const [search, setSearch] = useState("");
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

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
      <p className="mb-1 text-[10px] font-medium uppercase tracking-[0.25em] text-gold-600 dark:text-gold-500">
        Kosmetologia Estetyczna
      </p>
      <h1 className="font-display mb-1 text-2xl italic text-stone-900 dark:text-stone-100">Narzędzia</h1>
      <p className="mb-4 text-sm text-stone-500">
        Cennik zabiegów. Reszta narzędzi (szablony SMS, status telefonu, import z kalendarza) trafi tu w
        kolejnych fazach — patrz ROADMAP.md.
      </p>

      {error && (
        <div className="mb-4 rounded-sm bg-red-50 px-4 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
          {error}
        </div>
      )}

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="🔍 Szukaj zabiegu…"
        className="mb-3 w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-gold-300 dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
      />

      <div className="mb-4 space-y-2">
        {(() => {
          const filtered = search.trim()
            ? treatments.filter((t) => t.name.toLowerCase().includes(search.trim().toLowerCase()))
            : treatments;

          const groups = new Map<string, TreatmentType[]>();
          for (const t of filtered) {
            const key = groupKey(t.name);
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key)!.push(t);
          }
          const sortedGroups = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, "pl"));
          const searching = search.trim().length > 0;

          if (treatments.length === 0 && !adding) {
            return <p className="text-sm text-stone-400">Brak zabiegów w cenniku.</p>;
          }
          if (sortedGroups.length === 0) {
            return <p className="text-sm text-stone-400">Brak zabiegów pasujących do &quot;{search}&quot;.</p>;
          }

          return sortedGroups.map(([groupName, items]) => (
            <TreatmentGroup
              key={groupName}
              groupName={groupName}
              items={items.sort((a, b) => a.name.localeCompare(b.name, "pl"))}
              expanded={searching || expandedGroups.has(groupName)}
              onToggle={() =>
                setExpandedGroups((prev) => {
                  const next = new Set(prev);
                  if (next.has(groupName)) next.delete(groupName);
                  else next.add(groupName);
                  return next;
                })
              }
              editingId={editingId}
              editForm={editForm}
              setEditForm={setEditForm}
              startEdit={startEdit}
              submitEdit={submitEdit}
              cancelEdit={() => setEditingId(null)}
              remove={remove}
            />
          ));
        })()}
      </div>

      {adding ? (
        <div className="space-y-2 rounded-sm border border-gold-200 bg-white p-3 dark:border-stone-700 dark:bg-stone-900">
          <input
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Nazwa zabiegu"
            className="w-full rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
          />
          <div className="flex gap-2">
            <input
              type="number"
              value={form.price_pln}
              onChange={(e) => setForm((f) => ({ ...f, price_pln: e.target.value }))}
              placeholder="Cena (zł)"
              className="w-1/2 rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
            <input
              type="number"
              value={form.duration_minutes}
              onChange={(e) => setForm((f) => ({ ...f, duration_minutes: e.target.value }))}
              placeholder="Czas (min)"
              className="w-1/2 rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={submitNew}
              disabled={!form.name.trim() || !form.price_pln || !form.duration_minutes}
              className="flex-1 rounded-sm bg-gold-500 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
            >
              Dodaj
            </button>
            <button
              onClick={() => {
                setAdding(false);
                setForm(emptyForm);
              }}
              className="rounded-sm border border-stone-200 px-3 py-2 text-xs font-medium uppercase tracking-wide text-stone-600 dark:border-stone-700 dark:text-stone-300"
            >
              Anuluj
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="w-full rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-gold-600"
        >
          + Nowy zabieg
        </button>
      )}

      <CalendarImportSection />
      <DocumentTemplatesSection />
    </div>
  );
}

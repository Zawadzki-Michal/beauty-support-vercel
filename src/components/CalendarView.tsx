"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { appointmentsApi, treatmentTypesApi, type Appointment, type TreatmentType } from "@/lib/calendarApi";
import { clientsApi, type Client } from "@/lib/clientsApi";
import { smsApi, type ReminderCandidate } from "@/lib/smsApi";
import { vouchersApi, type ClientVoucher } from "@/lib/vouchersApi";

const DAY_START_HOUR = 7;
const DAY_END_HOUR = 21;
const HOUR_HEIGHT = 56;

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

const DAY_NAMES = ["Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota", "Niedziela"];
const MONTH_DAY_NAMES = ["Pon", "Wt", "Śr", "Czw", "Pt", "Sob", "Nd"];

function startOfWeek(date: Date): Date {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function toISODate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function timeFromOffsetY(offsetY: number): string {
  const totalMinutes = DAY_START_HOUR * 60 + (offsetY / HOUR_HEIGHT) * 60;
  const rounded = Math.max(DAY_START_HOUR * 60, Math.round(totalMinutes / 15) * 15);
  const hour = Math.floor(rounded / 60);
  const minute = rounded % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function ClientPicker({
  clients,
  value,
  onChange,
  onCreateClient,
}: {
  clients: Client[];
  value: number | "";
  onChange: (id: number) => void;
  onCreateClient: (name: string, phone: string) => Promise<Client>;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selected = clients.find((c) => c.id === value);
  const filtered = (query ? clients.filter((c) => c.name.toLowerCase().includes(query.toLowerCase())) : clients).slice(
    0,
    30
  );

  function startCreating() {
    setNewName(query);
    setNewPhone("");
    setError(null);
    setCreating(true);
  }

  async function submitCreate() {
    if (!newName.trim() || !newPhone.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const client = await onCreateClient(newName.trim(), newPhone.trim());
      onChange(client.id);
      setCreating(false);
      setOpen(false);
      setQuery("");
    } catch (e) {
      setError((e as Error).message);
    }
    setSaving(false);
  }

  return (
    <div className="relative">
      <input
        value={open ? query : selected?.name || ""}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          setQuery("");
          setOpen(true);
        }}
        onBlur={() => {
          if (creating) return;
          setTimeout(() => setOpen(false), 150);
        }}
        placeholder="🔍 Szukaj klientki…"
        className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
      />
      {open && (
        <div className="absolute z-20 mt-1 w-full rounded-sm border border-gold-200 bg-white shadow-lg dark:border-stone-700 dark:bg-stone-900">
          {creating ? (
            <div className="p-3">
              <p className="mb-2 text-xs font-medium text-stone-500">+ Nowa klientka</p>
              <input
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Imię i nazwisko"
                className="mb-2 w-full rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              />
              <input
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Telefon"
                className="mb-2 w-full rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
              />
              {error && <p className="mb-2 text-xs text-red-500">{error}</p>}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={submitCreate}
                  disabled={!newName.trim() || !newPhone.trim() || saving}
                  className="flex-1 rounded-sm bg-gold-500 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
                >
                  {saving ? "Dodawanie…" : "Dodaj"}
                </button>
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="rounded-sm border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
                >
                  Anuluj
                </button>
              </div>
            </div>
          ) : (
            <div className="max-h-48 overflow-y-auto">
              <button
                onMouseDown={(e) => {
                  e.preventDefault();
                  startCreating();
                }}
                className="block w-full border-b border-gold-100 px-3 py-2 text-left text-sm font-medium text-gold-600 hover:bg-gold-50 dark:border-stone-700 dark:text-gold-400 dark:hover:bg-stone-800"
              >
                + Dodaj nową klientkę
              </button>
              {filtered.length === 0 && <p className="p-3 text-sm text-stone-400">Brak wyników.</p>}
              {filtered.map((c) => (
                <button
                  key={c.id}
                  onMouseDown={() => {
                    onChange(c.id);
                    setOpen(false);
                    setQuery("");
                  }}
                  className="block w-full px-3 py-2 text-left text-sm hover:bg-gold-50 dark:hover:bg-stone-800"
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AppointmentFormFields({
  clients,
  treatments,
  clientId,
  setClientId,
  onCreateClient,
  treatmentId,
  setTreatmentId,
  date,
  setDate,
  time,
  setTime,
  price,
  setPrice,
  note,
  setNote,
}: {
  clients: Client[];
  treatments: TreatmentType[];
  clientId: number | "";
  setClientId: (id: number) => void;
  onCreateClient: (name: string, phone: string) => Promise<Client>;
  treatmentId: number | "";
  setTreatmentId: (id: number) => void;
  date: string;
  setDate: (d: string) => void;
  time: string;
  setTime: (t: string) => void;
  price: string;
  setPrice: (p: string) => void;
  note: string;
  setNote: (n: string) => void;
}) {
  function selectTreatment(id: number) {
    setTreatmentId(id);
    const t = treatments.find((x) => x.id === id);
    if (t) setPrice(String(t.price_pln));
  }

  const selectedTreatment = treatments.find((t) => t.id === treatmentId);
  const priceOverridden = !!selectedTreatment && price !== "" && Number(price) !== selectedTreatment.price_pln;

  return (
    <>
      <div className="mb-3">
        <label className="mb-1 block text-xs font-medium text-stone-500">👤 Klientka</label>
        <ClientPicker clients={clients} value={clientId} onChange={setClientId} onCreateClient={onCreateClient} />
      </div>
      <div className="mb-3">
        <label className="mb-1 block text-xs font-medium text-stone-500">💅 Zabieg</label>
        <select
          value={treatmentId}
          onChange={(e) => selectTreatment(Number(e.target.value))}
          className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
        >
          {treatments.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.price_pln} zł)
            </option>
          ))}
        </select>
      </div>
      <div className="mb-3 flex gap-3">
        <div className="flex-1">
          <label className="mb-1 block text-xs font-medium text-stone-500">📅 Data</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
          />
        </div>
        <div className="flex-1">
          <label className="mb-1 block text-xs font-medium text-stone-500">🕐 Godzina</label>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
          />
        </div>
      </div>
      <div className="mb-3">
        <label className="mb-1 block text-xs font-medium text-stone-500">💰 Cena (zł)</label>
        <input
          type="number"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
        />
        {selectedTreatment && (
          <p className="mt-1 text-xs text-stone-400">
            Domyślna cena zabiegu: {selectedTreatment.price_pln} zł.{" "}
            {priceOverridden ? (
              <button
                type="button"
                onClick={() => setPrice(String(selectedTreatment.price_pln))}
                className="text-gold-500 hover:underline"
              >
                Przywróć domyślną
              </button>
            ) : (
              "Możesz ją zmienić dla tej wizyty."
            )}
          </p>
        )}
      </div>
      <div className="mb-4">
        <label className="mb-1 block text-xs font-medium text-stone-500">💬 Komentarz</label>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder="np. uwagi, alergie, prośby klientki…"
          className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
        />
      </div>
    </>
  );
}

function NewAppointmentPopup({
  date,
  time,
  clients,
  treatments,
  onClose,
  onSave,
  onCreateClient,
  onGoToTreatments,
}: {
  date: string;
  time: string;
  clients: Client[];
  treatments: TreatmentType[];
  onClose: () => void;
  onSave: (data: {
    client_id: number;
    treatment_type_id: number;
    scheduled_at: string;
    price_charged_pln: number | null;
    note: string | null;
  }) => Promise<void>;
  onCreateClient: (name: string, phone: string) => Promise<Client>;
  onGoToTreatments: () => void;
}) {
  const [clientId, setClientId] = useState<number | "">(clients[0]?.id ?? "");
  const [treatmentId, setTreatmentId] = useState<number | "">(treatments[0]?.id ?? "");
  const [d, setD] = useState(date);
  const [t, setT] = useState(time);
  const [price, setPrice] = useState(treatments[0] ? String(treatments[0].price_pln) : "");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/30 sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-4 shadow-lg dark:bg-stone-900 sm:rounded-3xl sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl italic text-stone-900 dark:text-stone-100">+ Nowa wizyta — {time}</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
            ✕
          </button>
        </div>
        {treatments.length === 0 ? (
          <div className="rounded-sm bg-stone-50 p-3 text-sm text-stone-500 dark:bg-stone-800">
            Brak zabiegów w cenniku.{" "}
            <button onClick={onGoToTreatments} className="text-gold-500 hover:underline">
              Dodaj pierwszy zabieg
            </button>
            .
          </div>
        ) : (
          <>
            <AppointmentFormFields
              clients={clients}
              treatments={treatments}
              clientId={clientId}
              setClientId={setClientId}
              onCreateClient={onCreateClient}
              treatmentId={treatmentId}
              setTreatmentId={setTreatmentId}
              date={d}
              setDate={setD}
              time={t}
              setTime={setT}
              price={price}
              setPrice={setPrice}
              note={note}
              setNote={setNote}
            />
            {error && <p className="mb-3 text-sm text-red-500">{error}</p>}
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  if (!clientId || !treatmentId) return;
                  setSaving(true);
                  setError(null);
                  try {
                    await onSave({
                      client_id: clientId,
                      treatment_type_id: treatmentId,
                      scheduled_at: `${d}T${t}:00`,
                      price_charged_pln: price === "" ? null : Number(price),
                      note: note || null,
                    });
                  } catch (e) {
                    setError((e as Error).message);
                    setSaving(false);
                  }
                }}
                disabled={!clientId || !treatmentId || saving}
                className="flex-1 rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
              >
                Umów wizytę
              </button>
              <button
                onClick={onClose}
                className="rounded-sm border border-stone-200 bg-white px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
              >
                Anuluj
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function TomorrowRemindersPopup({ onClose }: { onClose: () => void }) {
  const [candidates, setCandidates] = useState<ReminderCandidate[] | null>(null);
  const [excluded, setExcluded] = useState<Set<number>>(new Set());
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ sent: number; failed: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    smsApi
      .tomorrowCandidates()
      .then(setCandidates)
      .catch((e) => setError(e.message));
  }, []);

  async function send() {
    if (!candidates) return;
    setSending(true);
    setError(null);
    try {
      const ids = candidates.filter((c) => !excluded.has(c.appointment_id)).map((c) => c.appointment_id);
      const res = await smsApi.sendTomorrowReminders(ids);
      setResult({ sent: res.sent, failed: res.failed });
    } catch (e) {
      setError((e as Error).message);
    }
    setSending(false);
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/30 sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-4 shadow-lg dark:bg-stone-900 sm:rounded-3xl sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl italic text-stone-900 dark:text-stone-100">📅 Przypomnienia na jutro</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
            ✕
          </button>
        </div>

        {result ? (
          <p className="text-sm text-stone-600 dark:text-stone-300">
            Wysłano {result.sent} {result.failed > 0 && `(nie udało się: ${result.failed})`}.
          </p>
        ) : !candidates ? (
          <p className="text-sm text-stone-400">Wczytywanie…</p>
        ) : candidates.length === 0 ? (
          <p className="text-sm text-stone-400">Brak wizyt na jutro bez wysłanego przypomnienia.</p>
        ) : (
          <>
            <p className="mb-2 text-xs text-stone-500">Odznacz, komu nie chcesz wysłać przypomnienia:</p>
            <div className="mb-4 max-h-64 space-y-1 overflow-y-auto">
              {candidates.map((c) => (
                <label
                  key={c.appointment_id}
                  className="flex items-center gap-2 rounded-sm bg-stone-50 px-3 py-2 text-sm dark:bg-stone-800"
                >
                  <input
                    type="checkbox"
                    checked={!excluded.has(c.appointment_id)}
                    onChange={(e) =>
                      setExcluded((prev) => {
                        const next = new Set(prev);
                        if (e.target.checked) next.delete(c.appointment_id);
                        else next.add(c.appointment_id);
                        return next;
                      })
                    }
                    className="h-4 w-4 rounded accent-gold-500"
                  />
                  <span className="flex-1">
                    {new Date(c.scheduled_at).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })}{" "}
                    {c.client_name} — {c.treatment_name}
                  </span>
                </label>
              ))}
            </div>
          </>
        )}

        {error && <p className="mb-3 text-sm text-red-500">{error}</p>}

        <div className="flex gap-2">
          {!result && candidates && candidates.length > 0 && (
            <button
              onClick={send}
              disabled={sending || excluded.size === candidates.length}
              className="flex-1 rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
            >
              {sending ? "Wysyłanie…" : `Wyślij (${candidates.length - excluded.size})`}
            </button>
          )}
          <button
            onClick={onClose}
            className="rounded-sm border border-stone-200 bg-white px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
          >
            {result ? "Zamknij" : "Anuluj"}
          </button>
        </div>
      </div>
    </div>
  );
}

function PaymentChoiceModal({
  vouchers,
  suggestedPrice,
  onClose,
  onCash,
  onVoucher,
}: {
  vouchers: ClientVoucher[];
  suggestedPrice: string;
  onClose: () => void;
  onCash: (price: number) => Promise<void>;
  onVoucher: (voucherId: number, amount: number) => Promise<void>;
}) {
  const [voucherId, setVoucherId] = useState<number | "">(vouchers[0]?.id ?? "");
  const [voucherAmount, setVoucherAmount] = useState(suggestedPrice);
  const [cashAmount, setCashAmount] = useState(suggestedPrice);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const selectedVoucher = vouchers.find((v) => v.id === voucherId);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/30 sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-4 shadow-lg dark:bg-stone-900 sm:rounded-3xl sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl italic text-stone-900 dark:text-stone-100">Jak zapłacono?</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
            ✕
          </button>
        </div>

        <div className="mb-4 rounded-sm bg-gold-50 p-3 dark:bg-gold-500/10">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gold-600 dark:text-gold-400">
            🎟️ Zapłać voucherem
          </p>
          {vouchers.length > 1 && (
            <select
              value={voucherId}
              onChange={(e) => setVoucherId(Number(e.target.value))}
              className="mb-2 w-full rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            >
              {vouchers.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.description} ({v.amount_remaining_pln.toFixed(2)} zł)
                </option>
              ))}
            </select>
          )}
          {vouchers.length === 1 && (
            <p className="mb-2 text-sm text-stone-600 dark:text-stone-300">
              {vouchers[0].description} — {vouchers[0].amount_remaining_pln.toFixed(2)} zł pozostało
            </p>
          )}
          <div className="flex gap-2">
            <input
              type="number"
              value={voucherAmount}
              onChange={(e) => setVoucherAmount(e.target.value)}
              placeholder="Kwota (zł)"
              className="w-full rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
            <button
              onClick={async () => {
                if (!voucherId) return;
                setSaving(true);
                setError(null);
                try {
                  await onVoucher(voucherId, Number(voucherAmount));
                } catch (e) {
                  setError((e as Error).message);
                  setSaving(false);
                }
              }}
              disabled={
                !voucherId ||
                !voucherAmount ||
                Number(voucherAmount) <= 0 ||
                (selectedVoucher ? Number(voucherAmount) > selectedVoucher.amount_remaining_pln : true) ||
                saving
              }
              className="shrink-0 rounded-sm bg-gold-500 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
            >
              Voucherem
            </button>
          </div>
        </div>

        <div className="mb-1 flex items-center gap-2 text-xs text-stone-400">
          <div className="h-px flex-1 bg-stone-200 dark:bg-stone-700" />
          lub
          <div className="h-px flex-1 bg-stone-200 dark:bg-stone-700" />
        </div>

        <div className="mt-3">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-500">💰 Gotówka / karta</p>
          <div className="flex gap-2">
            <input
              type="number"
              value={cashAmount}
              onChange={(e) => setCashAmount(e.target.value)}
              placeholder="Kwota (zł)"
              className="w-full rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
            <button
              onClick={async () => {
                setSaving(true);
                setError(null);
                try {
                  await onCash(Number(cashAmount));
                } catch (e) {
                  setError((e as Error).message);
                  setSaving(false);
                }
              }}
              disabled={!cashAmount || Number(cashAmount) <= 0 || saving}
              className="shrink-0 rounded-sm border border-stone-300 px-4 py-2 text-xs font-medium uppercase tracking-wide text-stone-600 disabled:opacity-40 dark:border-stone-700 dark:text-stone-300"
            >
              Gotówką
            </button>
          </div>
        </div>

        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}

        <button
          onClick={onClose}
          className="mt-4 w-full rounded-sm border border-stone-200 px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-stone-600 dark:border-stone-700 dark:text-stone-300"
        >
          Anuluj
        </button>
      </div>
    </div>
  );
}

function AppointmentModal({
  appointment,
  clients,
  treatments,
  onClose,
  onSaved,
  onDeleted,
  onCreateClient,
  onViewClient,
}: {
  appointment: Appointment;
  clients: Client[];
  treatments: TreatmentType[];
  onClose: () => void;
  onSaved: (id: number, patch: Record<string, unknown>) => Promise<void>;
  onDeleted: (id: number) => Promise<void>;
  onCreateClient: (name: string, phone: string) => Promise<Client>;
  onViewClient: (clientId: number) => void;
}) {
  const local = new Date(appointment.scheduled_at);
  const [date, setDate] = useState(toISODate(local));
  const [time, setTime] = useState(
    `${String(local.getHours()).padStart(2, "0")}:${String(local.getMinutes()).padStart(2, "0")}`
  );
  const [note, setNote] = useState(appointment.note || "");
  const [price, setPrice] = useState(appointment.price_charged_pln != null ? String(appointment.price_charged_pln) : "");
  const [clientId, setClientId] = useState<number | "">(appointment.client_id);
  const [treatmentId, setTreatmentId] = useState<number | "">(appointment.treatment_type_id);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sendingSms, setSendingSms] = useState<"booking" | "confirmation" | null>(null);
  const [smsSentAt, setSmsSentAt] = useState({
    booking: appointment.booking_sms_sent_at,
    confirmation: appointment.reminder_sent_at,
  });
  const [activeVouchers, setActiveVouchers] = useState<ClientVoucher[]>([]);
  const [showPaymentChoice, setShowPaymentChoice] = useState(false);
  const status = STATUS_LABEL[appointment.status] || STATUS_LABEL.scheduled;

  useEffect(() => {
    vouchersApi
      .listForClient(appointment.client_id)
      .then((vouchers) => setActiveVouchers(vouchers.filter((v) => v.amount_remaining_pln > 0)))
      .catch(() => {});
  }, [appointment.client_id]);

  async function sendSms(kind: "booking" | "confirmation") {
    setSendingSms(kind);
    setError(null);
    try {
      const result = await smsApi.sendForAppointment(appointment.id, kind);
      if (!result.ok) {
        setError(result.detail || "Nie udało się wysłać SMS-a.");
      } else {
        setSmsSentAt((s) => ({ ...s, [kind]: new Date().toISOString() }));
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setSendingSms(null);
  }

  const treatmentOptions = treatments.some((t) => t.id === appointment.treatment_type_id)
    ? treatments
    : [
        { id: appointment.treatment_type_id, name: appointment.treatment_name, price_pln: 0, duration_minutes: 0, active: true },
        ...treatments,
      ];

  async function changeStatus(newStatus: string) {
    if (newStatus === "completed" && activeVouchers.length > 0) {
      setShowPaymentChoice(true);
      return;
    }
    setSaving(true);
    setError(null);
    const patch: Record<string, unknown> = { status: newStatus };
    if (newStatus === "completed") {
      let finalPrice: string | number | null = price;
      if (finalPrice === "" || finalPrice === null) {
        finalPrice = window.prompt("Ile pobrano za wizytę (zł)?");
        if (finalPrice === null) {
          setSaving(false);
          return;
        }
      }
      patch.price_charged_pln = Number(finalPrice);
    }
    try {
      await onSaved(appointment.id, patch);
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  async function completeWithCash(finalPrice: number) {
    await onSaved(appointment.id, { status: "completed", price_charged_pln: finalPrice, paid_via_voucher_id: null });
    onClose();
  }

  async function completeWithVoucher(voucherId: number, amount: number) {
    await vouchersApi.redeem(
      appointment.client_id,
      voucherId,
      amount,
      `${appointment.treatment_name} — ${new Date(appointment.scheduled_at).toLocaleDateString("pl-PL")}`,
      appointment.id
    );
    await onSaved(appointment.id, { status: "completed", price_charged_pln: amount, paid_via_voucher_id: voucherId });
    onClose();
  }

  return (
    <>
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/30 sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-4 shadow-lg dark:bg-stone-900 sm:rounded-3xl sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl text-stone-900 dark:text-stone-100">{appointment.client_name}</h2>
            <p className="text-xs text-stone-500">{appointment.treatment_name}</p>
          </div>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
            ✕
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`inline-block rounded-full px-2.5 py-1 text-xs ${status.color}`}>{status.label}</span>
            {appointment.paid_via_voucher_id != null && (
              <span className="inline-block rounded-full bg-gold-50 px-2.5 py-1 text-xs text-gold-600 dark:bg-gold-500/10 dark:text-gold-400">
                🎟️ Voucher
              </span>
            )}
          </div>
          <button
            onClick={() => onViewClient(appointment.client_id)}
            className="rounded-full bg-gold-50 px-3 py-1.5 text-xs font-medium text-gold-600 hover:bg-gold-100 dark:bg-gold-500/10 dark:text-gold-400 dark:hover:bg-gold-500/20"
          >
            👤 Zobacz profil klientki
          </button>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {appointment.status === "scheduled" && (
            <button
              onClick={() => changeStatus("confirmed")}
              disabled={saving}
              className="shrink-0 whitespace-nowrap rounded-full bg-green-50 px-3 py-1.5 text-xs text-green-700 disabled:opacity-40 dark:bg-green-500/10 dark:text-green-400"
            >
              ✓ Potwierdź
            </button>
          )}
          {(appointment.status === "scheduled" || appointment.status === "confirmed") && (
            <>
              <button
                onClick={() => changeStatus("completed")}
                disabled={saving}
                className="shrink-0 whitespace-nowrap rounded-full bg-gold-50 px-3 py-1.5 text-xs text-gold-600 disabled:opacity-40 dark:bg-gold-500/10"
              >
                ✓ Wykonana
              </button>
              <button
                onClick={() => changeStatus("no_show")}
                disabled={saving}
                className="shrink-0 whitespace-nowrap rounded-full bg-amber-50 px-3 py-1.5 text-xs text-amber-700 disabled:opacity-40 dark:bg-amber-500/10 dark:text-amber-400"
              >
                🚫 Nie stawiła się
              </button>
              <button
                onClick={() => changeStatus("cancelled")}
                disabled={saving}
                className="shrink-0 whitespace-nowrap rounded-full bg-stone-100 px-3 py-1.5 text-xs text-stone-500 disabled:opacity-40 dark:bg-stone-700"
              >
                ✕ Odwołaj
              </button>
            </>
          )}
          {appointment.status !== "scheduled" && (
            <button
              onClick={() => changeStatus("scheduled")}
              disabled={saving}
              className="shrink-0 whitespace-nowrap rounded-full bg-stone-100 px-3 py-1.5 text-xs text-stone-500 disabled:opacity-40 dark:bg-stone-700"
            >
              ↩️ Cofnij do zaplanowanej
            </button>
          )}
        </div>

        <div className="mb-4 flex flex-wrap gap-2 border-t border-stone-100 pt-3 dark:border-stone-700">
          <button
            onClick={() => sendSms("booking")}
            disabled={sendingSms !== null}
            className="shrink-0 whitespace-nowrap rounded-full bg-stone-100 px-3 py-1.5 text-xs text-stone-600 disabled:opacity-40 dark:bg-stone-700 dark:text-stone-300"
          >
            💬 {smsSentAt.booking ? "Wyślij ponownie SMS rezerwacji" : "Wyślij SMS rezerwacji"}
          </button>
          <button
            onClick={() => sendSms("confirmation")}
            disabled={sendingSms !== null}
            className="shrink-0 whitespace-nowrap rounded-full bg-stone-100 px-3 py-1.5 text-xs text-stone-600 disabled:opacity-40 dark:bg-stone-700 dark:text-stone-300"
          >
            💬 {smsSentAt.confirmation ? "Wyślij ponownie przypomnienie" : "Wyślij przypomnienie"}
          </button>
          {(smsSentAt.booking || smsSentAt.confirmation) && (
            <p className="w-full text-[11px] text-stone-400">
              {smsSentAt.booking &&
                `Rezerwacja wysłana: ${new Date(smsSentAt.booking).toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" })}`}
              {smsSentAt.booking && smsSentAt.confirmation && " · "}
              {smsSentAt.confirmation &&
                `Przypomnienie wysłane: ${new Date(smsSentAt.confirmation).toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" })}`}
            </p>
          )}
        </div>

        {error && <p className="mb-3 text-sm text-red-500">{error}</p>}

        <AppointmentFormFields
          clients={clients}
          treatments={treatmentOptions}
          clientId={clientId}
          setClientId={setClientId}
          onCreateClient={onCreateClient}
          treatmentId={treatmentId}
          setTreatmentId={setTreatmentId}
          date={date}
          setDate={setDate}
          time={time}
          setTime={setTime}
          price={price}
          setPrice={setPrice}
          note={note}
          setNote={setNote}
        />

        <div className="flex gap-2">
          <button
            onClick={async () => {
              if (!clientId || !treatmentId) return;
              setSaving(true);
              setError(null);
              try {
                await onSaved(appointment.id, {
                  client_id: clientId,
                  treatment_type_id: treatmentId,
                  scheduled_at: `${date}T${time}:00`,
                  note: note || null,
                  price_charged_pln: price === "" ? null : Number(price),
                });
                onClose();
              } catch (e) {
                setError((e as Error).message);
                setSaving(false);
              }
            }}
            disabled={saving}
            className="flex-1 rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
          >
            Zapisz
          </button>
          <button
            onClick={async () => {
              if (!window.confirm(`Usunąć wizytę: ${appointment.client_name} — ${appointment.treatment_name}?`)) return;
              setSaving(true);
              setError(null);
              try {
                await onDeleted(appointment.id);
                onClose();
              } catch (e) {
                setError((e as Error).message);
                setSaving(false);
              }
            }}
            disabled={saving}
            className="rounded-sm border border-red-200 bg-white px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 disabled:opacity-40 dark:border-red-500/30 dark:bg-stone-800 dark:text-red-400 dark:hover:bg-stone-700"
          >
            🗑️ Usuń
          </button>
          <button
            onClick={onClose}
            className="rounded-sm border border-stone-200 bg-white px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
          >
            Anuluj
          </button>
        </div>
      </div>
    </div>
    {showPaymentChoice && (
      <PaymentChoiceModal
        vouchers={activeVouchers}
        suggestedPrice={price}
        onClose={() => setShowPaymentChoice(false)}
        onCash={completeWithCash}
        onVoucher={completeWithVoucher}
      />
    )}
    </>
  );
}

function DayView({
  day,
  appointments,
  treatmentDurations,
  onSlotClick,
  onSelectAppointment,
}: {
  day: Date;
  appointments: Appointment[];
  treatmentDurations: Record<number, number>;
  onSlotClick: (time: string) => void;
  onSelectAppointment: (a: Appointment) => void;
}) {
  const gridRef = useRef<HTMLDivElement>(null);
  const hours = Array.from({ length: DAY_END_HOUR - DAY_START_HOUR + 1 }, (_, i) => DAY_START_HOUR + i);
  const gridHeight = (DAY_END_HOUR - DAY_START_HOUR) * HOUR_HEIGHT;

  const dayAppts = appointments.filter((a) => new Date(a.scheduled_at).toDateString() === day.toDateString());

  function handleGridClick(e: React.MouseEvent) {
    if (!gridRef.current) return;
    const rect = gridRef.current.getBoundingClientRect();
    const offsetY = e.clientY - rect.top;
    onSlotClick(timeFromOffsetY(offsetY));
  }

  return (
    <div className="rounded-sm border border-stone-100 bg-white p-2 dark:border-stone-700 dark:bg-stone-800">
      <div ref={gridRef} className="relative ml-12" style={{ height: gridHeight }} onClick={handleGridClick}>
        {hours.map((h) => (
          <div
            key={h}
            className="absolute left-0 right-0 border-t border-stone-100 dark:border-stone-700"
            style={{ top: (h - DAY_START_HOUR) * HOUR_HEIGHT }}
          >
            <span className="absolute -left-12 -top-2.5 w-10 text-right text-xs text-stone-400">{h}:00</span>
          </div>
        ))}
        {dayAppts.map((a) => {
          const status = STATUS_LABEL[a.status] || STATUS_LABEL.scheduled;
          const start = new Date(a.scheduled_at);
          const startMinutes = start.getHours() * 60 + start.getMinutes();
          const top = (startMinutes - DAY_START_HOUR * 60) * (HOUR_HEIGHT / 60);
          const duration = treatmentDurations[a.treatment_type_id] || 45;
          const height = Math.max((duration * HOUR_HEIGHT) / 60, 22);
          return (
            <button
              key={a.id}
              onClick={(e) => {
                e.stopPropagation();
                onSelectAppointment(a);
              }}
              style={{ top, height }}
              className={`absolute left-0 right-2 overflow-hidden rounded-lg px-2 py-1 text-left text-xs shadow-sm ${status.color}`}
            >
              <span className="font-medium">
                {start.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })} {a.client_name}
                {a.paid_via_voucher_id != null && " 🎟️"}
              </span>
              {height > 30 && <span className="block truncate opacity-80">{a.treatment_name}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function CalendarView({ onViewClient }: { onViewClient: (clientId: number) => void }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [viewMode, setViewMode] = useState<"day" | "week" | "month">("day");
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [monthCursor, setMonthCursor] = useState(() => startOfMonth(new Date()));
  const [dayCursor, setDayCursor] = useState(() => new Date());
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [treatments, setTreatments] = useState<TreatmentType[]>([]);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [slotPopup, setSlotPopup] = useState<{ date: string; time: string } | null>(null);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  function goToDay(date: Date) {
    setDayCursor(date);
    setViewMode("day");
  }

  function goPrev() {
    if (viewMode === "month") setMonthCursor((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
    else if (viewMode === "day") setDayCursor((d) => new Date(d.getTime() - 86400000));
    else setWeekStart((d) => new Date(d.getTime() - 7 * 86400000));
  }

  function goNext() {
    if (viewMode === "month") setMonthCursor((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
    else if (viewMode === "day") setDayCursor((d) => new Date(d.getTime() + 86400000));
    else setWeekStart((d) => new Date(d.getTime() + 7 * 86400000));
  }

  function refresh() {
    setLoading(true);
    let start: Date;
    let end: Date;
    if (viewMode === "month") {
      start = startOfWeek(startOfMonth(monthCursor));
      end = new Date(start);
      end.setDate(end.getDate() + 41);
    } else if (viewMode === "day") {
      start = dayCursor;
      end = dayCursor;
    } else {
      start = weekStart;
      end = new Date(weekStart);
      end.setDate(end.getDate() + 6);
    }
    appointmentsApi
      .list(toISODate(start), toISODate(end))
      .then(setAppointments)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(refresh, [viewMode, weekStart, monthCursor, dayCursor]);

  useEffect(() => {
    clientsApi.list().then(setClients).catch(() => {});
    treatmentTypesApi.list().then(setTreatments).catch(() => {});
  }, []);

  // Deep-link from a client's appointment history: /calendar?appointment=123&date=2026-08-02
  useEffect(() => {
    const apptId = searchParams.get("appointment");
    const dateParam = searchParams.get("date");
    if (!apptId) return;
    if (dateParam) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      goToDay(new Date(dateParam));
    }
     
  }, [searchParams]);

  useEffect(() => {
    const apptId = searchParams.get("appointment");
    if (!apptId) return;
    const found = appointments.find((a) => a.id === Number(apptId));
    if (found) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedAppointment(found);
      router.replace("/calendar");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appointments, searchParams]);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });

  const treatmentDurations = Object.fromEntries(treatments.map((t) => [t.id, t.duration_minutes]));

  const monthGridStart = startOfWeek(startOfMonth(monthCursor));
  const monthDays = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(monthGridStart);
    d.setDate(d.getDate() + i);
    return d;
  });

  async function createClientInline(name: string, phone: string): Promise<Client> {
    const client = await clientsApi.create({ name, phone });
    setClients((cs) => [...cs, client].sort((a, b) => a.name.localeCompare(b.name, "pl")));
    return client;
  }

  async function markStatus(id: number, status: string) {
    if (status === "completed") {
      const appt = appointments.find((x) => x.id === id);
      if (appt && appt.price_charged_pln != null) {
        await appointmentsApi.update(id, { status: status as Appointment["status"] });
      } else {
        const price = window.prompt("Ile pobrano za wizytę (zł)?");
        if (price === null) return;
        await appointmentsApi.update(id, { status: status as Appointment["status"], price_charged_pln: Number(price) });
      }
    } else {
      await appointmentsApi.update(id, { status: status as Appointment["status"] });
    }
    refresh();
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto w-full max-w-4xl flex-1">
        <div className="mb-4 flex items-center justify-between gap-2">
          <button
            onClick={goPrev}
            className="shrink-0 whitespace-nowrap rounded-sm border border-stone-200 bg-white px-3 py-2 text-xs font-medium uppercase tracking-wide text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
          >
            <span className="sm:hidden">←</span>
            <span className="hidden sm:inline">
              ← {viewMode === "month" ? "Poprzedni miesiąc" : viewMode === "day" ? "Poprzedni dzień" : "Poprzedni tydzień"}
            </span>
          </button>
          <h2 className="font-display min-w-0 truncate text-center text-lg italic text-stone-700 dark:text-stone-300">
            {viewMode === "month"
              ? monthCursor.toLocaleDateString("pl-PL", { month: "long", year: "numeric" })
              : viewMode === "day"
                ? dayCursor.toLocaleDateString("pl-PL", { weekday: "long", day: "numeric", month: "long" })
                : `${days[0].toLocaleDateString("pl-PL", { day: "numeric", month: "long" })} – ${days[6].toLocaleDateString("pl-PL", { day: "numeric", month: "long" })}`}
          </h2>
          <button
            onClick={goNext}
            className="shrink-0 whitespace-nowrap rounded-sm border border-stone-200 bg-white px-3 py-2 text-xs font-medium uppercase tracking-wide text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
          >
            <span className="sm:hidden">→</span>
            <span className="hidden sm:inline">
              {viewMode === "month" ? "Następny miesiąc" : viewMode === "day" ? "Następny dzień" : "Następny tydzień"} →
            </span>
          </button>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {(["day", "week", "month"] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`shrink-0 whitespace-nowrap rounded-sm px-4 py-2 text-sm font-medium ${
                viewMode === mode
                  ? "bg-stone-800 text-white dark:bg-stone-100 dark:text-stone-900"
                  : "bg-white text-stone-500 hover:bg-stone-50 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
              }`}
            >
              {mode === "day" ? "Dzień" : mode === "week" ? "Tydzień" : "Miesiąc"}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-sm bg-red-50 px-4 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
            {error}
          </div>
        )}

        <div className="mb-4 flex flex-wrap gap-2">
          <button
            onClick={() => setSlotPopup({ date: toISODate(new Date()), time: "10:00" })}
            className="shrink-0 whitespace-nowrap rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-gold-600"
          >
            + Nowa wizyta
          </button>
          <button
            onClick={() => setRemindersOpen(true)}
            className="shrink-0 whitespace-nowrap rounded-sm border border-stone-200 bg-white px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
          >
            💬 Przypomnienia na jutro
          </button>
        </div>

        {loading && appointments.length === 0 ? (
          <p className="p-6 text-center text-sm text-stone-400">Wczytywanie…</p>
        ) : viewMode === "day" ? (
          <DayView
            day={dayCursor}
            appointments={appointments}
            treatmentDurations={treatmentDurations}
            onSlotClick={(time) => setSlotPopup({ date: toISODate(dayCursor), time })}
            onSelectAppointment={setSelectedAppointment}
          />
        ) : viewMode === "week" ? (
          <div className="space-y-6">
            {days.map((day, i) => {
              const dayAppts = appointments.filter((a) => new Date(a.scheduled_at).toDateString() === day.toDateString());
              return (
                <div key={i}>
                  <button
                    onClick={() => goToDay(day)}
                    className="mb-2 block text-left text-sm font-semibold text-stone-500 hover:text-gold-500 hover:underline"
                  >
                    {DAY_NAMES[i]}, {day.toLocaleDateString("pl-PL", { day: "numeric", month: "long" })}
                  </button>
                  {dayAppts.length === 0 ? (
                    <p className="text-sm text-stone-300 dark:text-stone-600">—</p>
                  ) : (
                    <div className="space-y-2">
                      {dayAppts.map((a) => {
                        const status = STATUS_LABEL[a.status] || STATUS_LABEL.scheduled;
                        return (
                          <div
                            key={a.id}
                            onClick={() => setSelectedAppointment(a)}
                            className="flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-sm bg-white p-3 shadow-sm hover:ring-2 hover:ring-gold-200 dark:bg-stone-800"
                          >
                            <div>
                              <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
                                🕐{" "}
                                {new Date(a.scheduled_at).toLocaleTimeString("pl-PL", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}{" "}
                                — {a.client_name}
                                {a.paid_via_voucher_id != null && " 🎟️"}
                              </p>
                              <p className="text-xs text-stone-500">{a.treatment_name}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`rounded-full px-2.5 py-1 text-xs ${status.color}`}>{status.label}</span>
                              {a.status === "scheduled" && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    markStatus(a.id, "confirmed");
                                  }}
                                  className="rounded-full bg-green-50 px-2.5 py-1 text-xs text-green-700 dark:bg-green-500/10 dark:text-green-400"
                                >
                                  ✓ Potwierdź
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div>
            <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-stone-500">
              {MONTH_DAY_NAMES.map((n) => (
                <div key={n}>{n}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {monthDays.map((day, i) => {
                const inMonth = day.getMonth() === monthCursor.getMonth();
                const isToday = day.toDateString() === new Date().toDateString();
                const dayAppts = appointments
                  .filter((a) => new Date(a.scheduled_at).toDateString() === day.toDateString())
                  .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
                const visible = dayAppts.slice(0, 3);
                const extra = dayAppts.length - visible.length;
                return (
                  <div
                    key={i}
                    className={`min-h-[5.5rem] rounded-xl border p-1.5 ${
                      inMonth
                        ? "border-stone-100 bg-white dark:border-stone-700 dark:bg-stone-800"
                        : "border-transparent bg-stone-50/50 dark:bg-stone-900/40"
                    }`}
                  >
                    <button
                      onClick={() => goToDay(day)}
                      className={`mb-1 text-xs ${
                        isToday
                          ? "inline-flex h-5 w-5 items-center justify-center rounded-full bg-gold-500 font-semibold text-white"
                          : inMonth
                            ? "text-stone-500 hover:text-gold-500"
                            : "text-stone-300 hover:text-gold-400 dark:text-stone-600"
                      }`}
                    >
                      {day.getDate()}
                    </button>
                    <div className="space-y-1">
                      {visible.map((a) => {
                        const status = STATUS_LABEL[a.status] || STATUS_LABEL.scheduled;
                        return (
                          <button
                            key={a.id}
                            onClick={() => setSelectedAppointment(a)}
                            className={`block w-full truncate rounded-md px-1 py-0.5 text-left text-[10px] leading-tight ${status.color}`}
                          >
                            {new Date(a.scheduled_at).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })}{" "}
                            {a.client_name}
                            {a.paid_via_voucher_id != null && " 🎟️"}
                          </button>
                        );
                      })}
                      {extra > 0 && <p className="text-[10px] text-stone-400">+{extra} więcej</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {selectedAppointment && (
        <AppointmentModal
          appointment={selectedAppointment}
          clients={clients}
          treatments={treatments}
          onClose={() => setSelectedAppointment(null)}
          onSaved={async (id, patch) => {
            await appointmentsApi.update(id, patch);
            refresh();
          }}
          onDeleted={async (id) => {
            await appointmentsApi.remove(id);
            refresh();
          }}
          onCreateClient={createClientInline}
          onViewClient={(clientId) => {
            setSelectedAppointment(null);
            onViewClient(clientId);
          }}
        />
      )}

      {slotPopup && (
        <NewAppointmentPopup
          date={slotPopup.date}
          time={slotPopup.time}
          clients={clients}
          treatments={treatments}
          onClose={() => setSlotPopup(null)}
          onSave={async (data) => {
            await appointmentsApi.create(data);
            setSlotPopup(null);
            refresh();
          }}
          onCreateClient={createClientInline}
          onGoToTreatments={() => router.push("/treatments")}
        />
      )}

      {remindersOpen && (
        <TomorrowRemindersPopup
          onClose={() => {
            setRemindersOpen(false);
            refresh();
          }}
        />
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { clientsApi, type Client, type ClientDetail, type ClientForm } from "@/lib/clientsApi";
import { documentsApi, type ClientDocument, type DocumentTemplate } from "@/lib/documentsApi";
import { smsApi, type SmsLogEntry } from "@/lib/smsApi";
import { vouchersApi, type ClientVoucher } from "@/lib/vouchersApi";
import { clientPhotosApi, type ClientPhoto, type PhotoKind } from "@/lib/clientPhotosApi";
import SignaturePad, { type SignaturePadHandle } from "@/components/SignaturePad";

const CHANNELS = [
  { value: "sms", label: "SMS", icon: "💬" },
  { value: "whatsapp", label: "WhatsApp", icon: "🟢" },
  { value: "facebook", label: "Facebook", icon: "📘" },
];

const emptyForm: ClientForm = {
  name: "",
  phone: "",
  has_whatsapp: false,
  facebook_handle: "",
  preferred_channel: "sms",
  notes: "",
};

function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="m-4 mb-0 rounded-sm bg-red-50 px-4 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
      {message}
    </div>
  );
}

function ClientForm_({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Partial<ClientForm>;
  onSave: (form: ClientForm) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<ClientForm>({ ...emptyForm, ...initial });

  function set<K extends keyof ClientForm>(field: K, value: ClientForm[K]) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-1 block text-xs font-medium text-stone-500">Imię i nazwisko</label>
        <input
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
          className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-gold-300 dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-stone-500">📞 Telefon</label>
        <input
          value={form.phone}
          onChange={(e) => set("phone", e.target.value)}
          className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-gold-300 dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.has_whatsapp}
          onChange={(e) => set("has_whatsapp", e.target.checked)}
          className="h-5 w-5 rounded accent-gold-500"
        />
        🟢 Ten numer ma WhatsApp
      </label>
      <div>
        <label className="mb-1 block text-xs font-medium text-stone-500">📘 Facebook (opcjonalnie)</label>
        <input
          value={form.facebook_handle}
          onChange={(e) => set("facebook_handle", e.target.value)}
          className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-gold-300 dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-stone-500">Preferowany kontakt</label>
        <div className="flex gap-2">
          {CHANNELS.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => set("preferred_channel", c.value)}
              className={`flex-1 rounded-sm border px-3 py-2.5 text-sm ${
                form.preferred_channel === c.value
                  ? "border-gold-400 bg-gold-50 text-gold-600 dark:bg-gold-500/10"
                  : "border-stone-200 text-stone-500 dark:border-stone-700"
              }`}
            >
              {c.icon} {c.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-stone-500">Notatki</label>
        <textarea
          value={form.notes}
          onChange={(e) => set("notes", e.target.value)}
          rows={3}
          className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-gold-300 dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
        />
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => onSave(form)}
          disabled={!form.name.trim() || !form.phone.trim()}
          className="flex-1 rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
        >
          Zapisz
        </button>
        <button
          onClick={onCancel}
          className="rounded-sm border border-stone-200 px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-stone-600 dark:border-stone-700 dark:text-stone-300"
        >
          Anuluj
        </button>
      </div>
    </div>
  );
}

function PhoneLink({ phone }: { phone: string }) {
  const dialable = phone.replace(/[^\d+]/g, "");
  return (
    <div className="flex gap-3 text-sm">
      <a href={`tel:${dialable}`} className="text-stone-500 hover:text-gold-500 hover:underline">
        📞 {phone}
      </a>
      <a href={`sms:${dialable}`} className="text-stone-500 hover:text-gold-500 hover:underline">
        💬 SMS
      </a>
    </div>
  );
}

function AppointmentRow({
  appointment,
  onClick,
}: {
  appointment: ClientDetail["appointments"][number];
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center justify-between rounded-sm bg-stone-50 px-4 py-3 text-left text-sm hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700"
    >
      <div>
        <p className="font-medium text-stone-800 dark:text-stone-200">{appointment.treatment_name}</p>
        <p className="text-stone-500">
          {new Date(appointment.scheduled_at).toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" })}
        </p>
      </div>
      <span className="rounded-full bg-white px-2.5 py-1 text-xs text-stone-500 dark:bg-stone-700">
        {appointment.status}
      </span>
    </button>
  );
}

function SignDocumentPanel({
  clientId,
  onClose,
  onSigned,
}: {
  clientId: number;
  onClose: () => void;
  onSigned: () => void;
}) {
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [templateId, setTemplateId] = useState<number | "">("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const padRef = useRef<SignaturePadHandle | null>(null);

  useEffect(() => {
    documentsApi
      .listTemplates()
      .then((rows) => {
        setTemplates(rows);
        if (rows[0]) setTemplateId(rows[0].id);
      })
      .catch((e) => setError(e.message));
  }, []);

  async function submit() {
    if (!templateId || !padRef.current || padRef.current.isEmpty()) return;
    setSaving(true);
    setError(null);
    try {
      await documentsApi.signClientDocument(clientId, templateId, padRef.current.toDataURL());
      onSigned();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/30 sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-4 shadow-lg dark:bg-stone-900 sm:rounded-3xl sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl italic text-stone-900 dark:text-stone-100">✍️ Podpisz dokument</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600">
            ✕
          </button>
        </div>

        {templates.length === 0 ? (
          <p className="text-sm text-stone-400">
            Brak dodanych dokumentów. Dodaj wzór w zakładce Narzędzia.
          </p>
        ) : (
          <>
            <div className="mb-3">
              <label className="mb-1 block text-xs font-medium text-stone-500">Dokument</label>
              <select
                value={templateId}
                onChange={(e) => setTemplateId(Number(e.target.value))}
                className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <label className="mb-1 block text-xs font-medium text-stone-500">Podpis</label>
            <SignaturePad ref={padRef} />
            <button
              onClick={() => padRef.current?.clear()}
              className="mt-2 text-xs text-stone-500 hover:text-gold-500"
            >
              Wyczyść podpis
            </button>

            {error && (
              <div className="mt-3 rounded-sm bg-red-50 px-4 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
                {error}
              </div>
            )}

            <div className="mt-4 flex gap-2">
              <button
                onClick={submit}
                disabled={saving}
                className="flex-1 rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
              >
                {saving ? "Zapisywanie…" : "Podpisz"}
              </button>
              <button
                onClick={onClose}
                className="rounded-sm border border-stone-200 px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-stone-600 dark:border-stone-700 dark:text-stone-300"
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

function SmsThreadBubble({ entry }: { entry: SmsLogEntry }) {
  const outbound = entry.direction === "outbound";
  const failed = entry.status === "failed";
  return (
    <div className={`flex ${outbound ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[80%] rounded-sm px-3 py-2 text-sm ${
          failed
            ? "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400"
            : outbound
              ? "bg-gold-500 text-white"
              : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-200"
        }`}
      >
        <p className="whitespace-pre-wrap">{entry.body}</p>
        <p className={`mt-1 text-[10px] ${outbound && !failed ? "text-gold-100" : "opacity-60"}`}>
          {new Date(entry.created_at).toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" })}
          {entry.kind && ` · ${entry.kind === "booking" ? "potwierdzenie rezerwacji" : "przypomnienie"}`}
          {failed && ` · błąd: ${entry.error}`}
        </p>
      </div>
    </div>
  );
}

function SmsThread({ clientId }: { clientId: number }) {
  const [log, setLog] = useState<SmsLogEntry[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function load() {
    smsApi.clientLog(clientId).then(setLog).catch(() => {});
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  async function send() {
    if (!text.trim()) return;
    setSending(true);
    setError(null);
    try {
      const result = await smsApi.sendToClient(clientId, text.trim());
      if (!result.ok) setError(result.detail || "Nie udało się wysłać SMS-a.");
      setText("");
      load();
    } catch (e) {
      setError((e as Error).message);
    }
    setSending(false);
  }

  return (
    <div>
      <h3 className="mb-2 text-sm font-medium text-stone-500">💬 SMS</h3>
      <div className="max-h-72 space-y-2 overflow-y-auto rounded-sm bg-stone-50 p-3 dark:bg-stone-900">
        {log.length === 0 ? (
          <p className="text-sm text-stone-400">Brak wiadomości SMS.</p>
        ) : (
          [...log].reverse().map((entry) => <SmsThreadBubble key={entry.id} entry={entry} />)
        )}
      </div>
      {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
      <div className="mt-2 flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send();
          }}
          placeholder="Napisz wiadomość…"
          className="flex-1 rounded-sm border border-gold-200 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-gold-300 dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
        />
        <button
          onClick={send}
          disabled={sending || !text.trim()}
          className="rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
        >
          Wyślij
        </button>
      </div>
    </div>
  );
}

function VoucherFormModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (description: string, amountTotalPln: number) => Promise<void>;
}) {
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
                setSaving(true);
                setError(null);
                try {
                  await onSave(description.trim(), Number(amount));
                } catch (e) {
                  setError((e as Error).message);
                  setSaving(false);
                }
              }}
              disabled={!description.trim() || !amount || Number(amount) <= 0 || saving}
              className="flex-1 rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
            >
              Zapisz voucher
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

function RedeemVoucherModal({
  voucher,
  onClose,
  onRedeem,
}: {
  voucher: ClientVoucher;
  onClose: () => void;
  onRedeem: (amountPln: number, note: string) => Promise<void>;
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/30 sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-4 shadow-lg dark:bg-stone-900 sm:rounded-3xl sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl italic text-stone-900 dark:text-stone-100">Wykorzystaj voucher</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
            ✕
          </button>
        </div>
        <p className="mb-3 text-sm text-stone-500">
          {voucher.description} — pozostało {voucher.amount_remaining_pln.toFixed(2)} zł
        </p>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">Kwota do wykorzystania (zł)</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">Notatka (opcjonalnie)</label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="np. wizyta 12.08"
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
                  await onRedeem(Number(amount), note.trim());
                } catch (e) {
                  setError((e as Error).message);
                  setSaving(false);
                }
              }}
              disabled={!amount || Number(amount) <= 0 || Number(amount) > voucher.amount_remaining_pln || saving}
              className="flex-1 rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
            >
              Zatwierdź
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

function VoucherSection({ clientId }: { clientId: number }) {
  const [vouchers, setVouchers] = useState<ClientVoucher[]>([]);
  const [adding, setAdding] = useState(false);
  const [redeeming, setRedeeming] = useState<ClientVoucher | null>(null);
  const [error, setError] = useState<string | null>(null);

  function load() {
    vouchersApi.listForClient(clientId).then(setVouchers).catch((e) => setError(e.message));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-medium text-stone-500">🎟️ Vouchery</h3>
        <button onClick={() => setAdding(true)} className="text-sm text-gold-500 hover:underline">
          + Nowy voucher
        </button>
      </div>
      {error && <p className="mb-2 text-sm text-red-500">{error}</p>}
      {vouchers.length === 0 ? (
        <p className="text-sm text-stone-400">Brak voucherów.</p>
      ) : (
        <div className="space-y-2">
          {vouchers.map((v) => (
            <div
              key={v.id}
              className="flex items-center justify-between gap-2 rounded-sm bg-stone-50 px-4 py-3 text-sm dark:bg-stone-800"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-stone-800 dark:text-stone-200">{v.description}</p>
                <p className="text-xs text-stone-500">
                  Zakupiono {new Date(v.purchased_at).toLocaleDateString("pl-PL", { dateStyle: "medium" })}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <div className="text-right">
                  <p
                    className={`font-medium ${v.amount_remaining_pln > 0 ? "text-gold-600 dark:text-gold-400" : "text-stone-400 line-through"}`}
                  >
                    {v.amount_remaining_pln.toFixed(2)} zł
                  </p>
                  <p className="text-xs text-stone-400">z {v.amount_total_pln.toFixed(2)} zł</p>
                </div>
                {v.amount_remaining_pln > 0 && (
                  <button
                    onClick={() => setRedeeming(v)}
                    className="rounded-full bg-gold-50 px-3 py-1.5 text-xs font-medium text-gold-600 hover:bg-gold-100 dark:bg-gold-500/10 dark:text-gold-400"
                  >
                    Wykorzystaj
                  </button>
                )}
                <button
                  onClick={async () => {
                    if (!window.confirm(`Usunąć voucher "${v.description}"?`)) return;
                    await vouchersApi.remove(clientId, v.id);
                    load();
                  }}
                  className="text-xs text-red-500 hover:underline"
                >
                  Usuń
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {adding && (
        <VoucherFormModal
          onClose={() => setAdding(false)}
          onSave={async (description, amountTotalPln) => {
            await vouchersApi.create(clientId, description, amountTotalPln);
            setAdding(false);
            load();
          }}
        />
      )}

      {redeeming && (
        <RedeemVoucherModal
          voucher={redeeming}
          onClose={() => setRedeeming(null)}
          onRedeem={async (amountPln, note) => {
            await vouchersApi.redeem(clientId, redeeming.id, amountPln, note || undefined);
            setRedeeming(null);
            load();
          }}
        />
      )}
    </div>
  );
}

const PHOTO_KIND_LABEL: Record<PhotoKind, string> = { before: "Przed", after: "Po", other: "Inne" };

function UploadPhotoModal({
  onClose,
  onUpload,
}: {
  onClose: () => void;
  onUpload: (kind: PhotoKind, file: File, caption: string) => Promise<void>;
}) {
  const [kind, setKind] = useState<PhotoKind>("before");
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/30 sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-4 shadow-lg dark:bg-stone-900 sm:rounded-3xl sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl italic text-stone-900 dark:text-stone-100">📷 Dodaj zdjęcie</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
            ✕
          </button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">Rodzaj</label>
            <div className="flex gap-2">
              {(["before", "after", "other"] as PhotoKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={`flex-1 rounded-sm border px-3 py-2.5 text-sm ${
                    kind === k
                      ? "border-gold-400 bg-gold-50 text-gold-600 dark:bg-gold-500/10"
                      : "border-stone-200 text-stone-500 dark:border-stone-700"
                  }`}
                >
                  {PHOTO_KIND_LABEL[k]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">Zdjęcie</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="w-full text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-500">Opis (opcjonalnie)</label>
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
            />
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={async () => {
                if (!file) return;
                setSaving(true);
                setError(null);
                try {
                  await onUpload(kind, file, caption.trim());
                } catch (e) {
                  setError((e as Error).message);
                  setSaving(false);
                }
              }}
              disabled={!file || saving}
              className="flex-1 rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
            >
              {saving ? "Wysyłanie…" : "Dodaj"}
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

function PhotoSection({ clientId }: { clientId: number }) {
  const [photos, setPhotos] = useState<ClientPhoto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function load() {
    clientPhotosApi.list(clientId).then(setPhotos).catch((e) => setError(e.message));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-medium text-stone-500">📷 Zdjęcia</h3>
        <button onClick={() => setUploading(true)} className="text-sm text-gold-500 hover:underline">
          + Dodaj zdjęcie
        </button>
      </div>
      {error && <p className="mb-2 text-sm text-red-500">{error}</p>}
      {photos.length === 0 ? (
        <p className="text-sm text-stone-400">Brak zdjęć.</p>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((p) => (
            <div
              key={p.id}
              className="group relative aspect-square overflow-hidden rounded-sm bg-stone-100 dark:bg-stone-800"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- dynamic, auth-gated API route, not a static asset next/image can optimize */}
              <img
                src={clientPhotosApi.fileUrl(clientId, p.id)}
                alt={p.caption ?? PHOTO_KIND_LABEL[p.kind]}
                className="h-full w-full object-cover"
              />
              <span className="absolute left-1 top-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white">
                {PHOTO_KIND_LABEL[p.kind]}
              </span>
              <button
                onClick={async () => {
                  if (!window.confirm("Usunąć to zdjęcie?")) return;
                  await clientPhotosApi.remove(clientId, p.id);
                  load();
                }}
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-xs text-white opacity-0 group-hover:opacity-100"
                aria-label="Usuń zdjęcie"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      {uploading && (
        <UploadPhotoModal
          onClose={() => setUploading(false)}
          onUpload={async (kind, file, caption) => {
            await clientPhotosApi.upload(clientId, kind, file, caption || undefined);
            setUploading(false);
            load();
          }}
        />
      )}
    </div>
  );
}

function ClientDetailPanel({
  clientId,
  onChanged,
  onDeleted,
  onBack,
  onViewAppointment,
}: {
  clientId: number;
  onChanged: () => void;
  onDeleted: () => void;
  onBack: () => void;
  onViewAppointment: (appointment: ClientDetail["appointments"][number]) => void;
}) {
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [documents, setDocuments] = useState<ClientDocument[]>([]);
  const [signing, setSigning] = useState(false);

  function load() {
    clientsApi.get(clientId).then(setClient).catch((e) => setError(e.message));
  }

  function loadDocuments() {
    documentsApi.listClientDocuments(clientId).then(setDocuments).catch(() => {});
  }

  useEffect(() => {
    // Standard fetch-on-param-change pattern — reset local view state and
    // reload when the selected client changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEditing(false);
    setClient(null);
    load();
    loadDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  if (error) return <ErrorBanner message={error} />;
  if (!client) return <p className="p-6 text-sm text-stone-400">Wczytywanie…</p>;

  if (editing) {
    return (
      <div className="p-4 sm:p-6">
        <button onClick={onBack} className="mb-3 text-sm text-gold-500 hover:underline sm:hidden">
          ← Wszystkie klientki
        </button>
        <ClientForm_
          initial={{
            name: client.name,
            phone: client.phone,
            has_whatsapp: client.has_whatsapp,
            facebook_handle: client.facebook_handle ?? "",
            preferred_channel: client.preferred_channel,
            notes: client.notes ?? "",
          }}
          onCancel={() => setEditing(false)}
          onSave={async (form) => {
            await clientsApi.update(clientId, form);
            setEditing(false);
            load();
            onChanged();
          }}
        />
      </div>
    );
  }

  const channel = CHANNELS.find((c) => c.value === client.preferred_channel);
  const now = new Date();
  const upcoming = client.appointments
    .filter((a) => new Date(a.scheduled_at) >= now)
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
  const history = client.appointments
    .filter((a) => new Date(a.scheduled_at) < now)
    .sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime());

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <button onClick={onBack} className="text-sm text-gold-500 hover:underline sm:hidden">
        ← Wszystkie klientki
      </button>
      <div className="flex items-start justify-between">
        <div>
          <h2 className="font-display text-2xl text-stone-900 dark:text-stone-100">{client.name}</h2>
          <PhoneLink phone={client.phone} />
        </div>
        <button
          onClick={() => setEditing(true)}
          className="rounded-sm border border-stone-200 px-3 py-2 text-xs font-medium uppercase tracking-wide text-stone-600 dark:border-stone-700 dark:text-stone-300"
        >
          ✏️ Edytuj
        </button>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        {client.has_whatsapp && (
          <span className="rounded-full bg-green-50 px-3 py-1 text-green-700 dark:bg-green-500/10 dark:text-green-400">
            🟢 WhatsApp
          </span>
        )}
        {client.facebook_handle && (
          <span className="rounded-full bg-blue-50 px-3 py-1 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400">
            📘 {client.facebook_handle}
          </span>
        )}
        <span className="rounded-full bg-gold-50 px-3 py-1 text-gold-600 dark:bg-gold-500/10">
          Preferuje: {channel?.icon} {channel?.label}
        </span>
      </div>

      {client.notes && (
        <p className="rounded-sm bg-stone-50 p-3 text-sm text-stone-600 dark:bg-stone-800 dark:text-stone-300">
          {client.notes}
        </p>
      )}

      <div>
        <h3 className="mb-2 text-sm font-medium text-stone-500">Nadchodzące wizyty</h3>
        {upcoming.length === 0 ? (
          <p className="text-sm text-stone-400">Brak zaplanowanych wizyt.</p>
        ) : (
          <div className="space-y-2">
            {upcoming.map((a) => (
              <AppointmentRow key={a.id} appointment={a} onClick={() => onViewAppointment(a)} />
            ))}
          </div>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-medium text-stone-500">Historia zabiegów</h3>
        {history.length === 0 ? (
          <p className="text-sm text-stone-400">Brak wcześniejszych wizyt.</p>
        ) : (
          <div className="space-y-2">
            {history.map((a) => (
              <AppointmentRow key={a.id} appointment={a} onClick={() => onViewAppointment(a)} />
            ))}
          </div>
        )}
      </div>

      <VoucherSection clientId={clientId} />

      <PhotoSection clientId={clientId} />

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-medium text-stone-500">Podpisane dokumenty</h3>
          <button
            onClick={() => setSigning(true)}
            className="rounded-sm border border-gold-200 px-3 py-1.5 text-xs font-medium text-gold-600 dark:border-stone-700"
          >
            ✍️ Podpisz dokument
          </button>
        </div>
        {documents.length === 0 ? (
          <p className="text-sm text-stone-400">Brak podpisanych dokumentów.</p>
        ) : (
          <div className="space-y-2">
            {documents.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-sm bg-stone-50 px-4 py-3 text-sm dark:bg-stone-800"
              >
                <a
                  href={documentsApi.clientDocumentFileUrl(clientId, d.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 flex-1 truncate font-medium text-stone-800 hover:text-gold-500 dark:text-stone-200"
                >
                  📄 {d.document_type}
                  <span className="ml-2 text-xs font-normal text-stone-500">
                    {new Date(d.signed_at).toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                </a>
                <button
                  onClick={async () => {
                    if (!window.confirm("Usunąć podpisany dokument?")) return;
                    await documentsApi.removeClientDocument(clientId, d.id);
                    loadDocuments();
                  }}
                  className="ml-2 shrink-0 text-xs text-red-500 hover:underline"
                >
                  Usuń
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <SmsThread clientId={clientId} />

      <button
        onClick={async () => {
          if (!window.confirm(`Usunąć klientkę ${client.name}?`)) return;
          try {
            await clientsApi.remove(clientId);
            onDeleted();
          } catch (e) {
            setError((e as Error).message);
          }
        }}
        className="text-sm text-red-500 hover:underline"
      >
        Usuń klientkę
      </button>

      {signing && (
        <SignDocumentPanel clientId={clientId} onClose={() => setSigning(false)} onSigned={loadDocuments} />
      )}
    </div>
  );
}

export default function ClientsView() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  function refresh() {
    setLoading(true);
    clientsApi
      .list(search || undefined)
      .then(setClients)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    // Standard fetch-on-param-change pattern — reload the list when the
    // search term changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // Deep-link from the calendar (AppointmentModal "Zobacz profil klientki"):
  // /clients?focus=123 — select that client, then drop the param.
  useEffect(() => {
    const focus = searchParams.get("focus");
    if (!focus) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedId(Number(focus));
    setAdding(false);
    router.replace("/clients");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  return (
    <div className="flex h-full min-h-0 flex-col sm:flex-row">
      <div
        className={`${
          selectedId != null || adding ? "hidden" : "flex"
        } h-full shrink-0 flex-col border-gold-100 dark:border-stone-800 sm:flex sm:h-full sm:w-80 sm:border-b-0 sm:border-r`}
      >
        <div className="space-y-2 p-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Szukaj klientki…"
            className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-gold-300 dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
          />
          <button
            onClick={() => {
              setAdding(true);
              setSelectedId(null);
            }}
            className="w-full rounded-sm bg-gold-500 px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-gold-600"
          >
            + Nowa klientka
          </button>
        </div>
        <div className="flex-1 space-y-1 overflow-y-auto px-2 pb-2">
          {loading && clients.length === 0 ? (
            <p className="p-3 text-sm text-stone-400">Wczytywanie…</p>
          ) : (
            <>
              {clients.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setSelectedId(c.id);
                    setAdding(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-sm px-3 py-2.5 text-left ${
                    selectedId === c.id
                      ? "bg-white shadow-sm dark:bg-stone-800"
                      : "hover:bg-white/60 dark:hover:bg-stone-800/60"
                  }`}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-100 text-sm font-semibold text-gold-600 dark:bg-gold-500/20">
                    {c.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-stone-800 dark:text-stone-200">{c.name}</p>
                    <p className="truncate text-xs text-stone-500">{c.phone}</p>
                  </span>
                </button>
              ))}
              {clients.length === 0 && <p className="p-3 text-sm text-stone-400">Brak klientek.</p>}
            </>
          )}
        </div>
      </div>

      <div className={`${selectedId != null || adding ? "flex" : "hidden"} flex-1 flex-col overflow-y-auto sm:flex`}>
        <ErrorBanner message={error} />
        {adding && (
          <div className="p-4 sm:p-6">
            <button onClick={() => setAdding(false)} className="mb-3 text-sm text-gold-500 hover:underline sm:hidden">
              ← Wszystkie klientki
            </button>
            <h2 className="mb-4 font-display text-xl italic text-stone-900 dark:text-stone-100">Nowa klientka</h2>
            <ClientForm_
              onCancel={() => setAdding(false)}
              onSave={async (form) => {
                const created = await clientsApi.create(form);
                setAdding(false);
                refresh();
                setSelectedId(created.id);
              }}
            />
          </div>
        )}
        {!adding && selectedId != null && (
          <ClientDetailPanel
            clientId={selectedId}
            onChanged={refresh}
            onDeleted={() => {
              setSelectedId(null);
              refresh();
            }}
            onBack={() => setSelectedId(null)}
            onViewAppointment={(a) => {
              const d = new Date(a.scheduled_at);
              const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
              router.push(`/calendar?appointment=${a.id}&date=${iso}`);
            }}
          />
        )}
        {!adding && selectedId == null && (
          <p className="p-8 text-center text-sm text-stone-400">Wybierz klientkę z listy albo dodaj nową.</p>
        )}
      </div>
    </div>
  );
}

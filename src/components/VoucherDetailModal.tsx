"use client";

import { useEffect, useState } from "react";
import { vouchersApi, type ClientVoucher, type VoucherRedemption } from "@/lib/vouchersApi";

export default function VoucherDetailModal({
  voucher,
  onClose,
  onChanged,
}: {
  voucher: ClientVoucher;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [current, setCurrent] = useState(voucher);
  const [redemptions, setRedemptions] = useState<VoucherRedemption[] | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editDescription, setEditDescription] = useState(voucher.description);
  const [editTotal, setEditTotal] = useState(String(voucher.amount_total_pln));
  const [editRemaining, setEditRemaining] = useState(String(voucher.amount_remaining_pln));
  const [deleting, setDeleting] = useState(false);

  function loadRedemptions() {
    vouchersApi.listRedemptions(current.id).then(setRedemptions).catch((e) => setError(e.message));
  }

  useEffect(() => {
    loadRedemptions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.id]);

  async function submitRedeem() {
    setSaving(true);
    setError(null);
    try {
      const updated = await vouchersApi.redeem(current.client_id, current.id, Number(amount), note.trim() || undefined);
      setCurrent(updated);
      setAmount("");
      setNote("");
      loadRedemptions();
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    }
    setSaving(false);
  }

  async function saveEdit() {
    setSaving(true);
    setError(null);
    try {
      const updated = await vouchersApi.update(current.client_id, current.id, {
        description: editDescription.trim(),
        amount_total_pln: Number(editTotal),
        amount_remaining_pln: Number(editRemaining),
      });
      setCurrent(updated);
      setEditing(false);
    } catch (e) {
      setError((e as Error).message);
    }
    setSaving(false);
  }

  async function removeVoucher() {
    if (!window.confirm(`Usunąć voucher "${current.description}"?`)) return;
    setDeleting(true);
    setError(null);
    try {
      await vouchersApi.remove(current.client_id, current.id);
      onChanged();
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setDeleting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/30 sm:items-center">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-4 shadow-lg dark:bg-stone-900 sm:rounded-3xl sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl italic text-stone-900 dark:text-stone-100">🎟️ {current.description}</h2>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setEditing((v) => !v)}
              className="text-stone-400 hover:text-gold-500 dark:hover:text-gold-400"
              aria-label="Edytuj voucher"
            >
              ✎
            </button>
            <button onClick={onClose} className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
              ✕
            </button>
          </div>
        </div>

        {editing ? (
          <div className="mb-4 space-y-2 rounded-sm bg-stone-50 p-3 dark:bg-stone-800">
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-500">Opis</label>
              <input
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="mb-1 block text-xs font-medium text-stone-500">Kwota całkowita (zł)</label>
                <input
                  type="number"
                  value={editTotal}
                  onChange={(e) => setEditTotal(e.target.value)}
                  className="w-full rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-xs font-medium text-stone-500">Pozostało (zł)</label>
                <input
                  type="number"
                  value={editRemaining}
                  onChange={(e) => setEditRemaining(e.target.value)}
                  className="w-full rounded-sm border border-gold-200 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={saveEdit}
                disabled={!editDescription.trim() || !editTotal || !editRemaining || saving}
                className="flex-1 rounded-sm bg-gold-500 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
              >
                {saving ? "Zapisywanie…" : "Zapisz zmiany"}
              </button>
              <button
                onClick={() => setEditing(false)}
                className="rounded-sm border border-stone-200 px-4 py-2 text-xs font-medium uppercase tracking-wide text-stone-600 dark:border-stone-700 dark:text-stone-300"
              >
                Anuluj
              </button>
            </div>
          </div>
        ) : (
          <p className="mb-4 text-sm text-stone-500">
            Zakupiono {new Date(current.purchased_at).toLocaleDateString("pl-PL", { dateStyle: "medium" })} ·{" "}
            <span
              className={`font-medium ${current.amount_remaining_pln > 0 ? "text-gold-600 dark:text-gold-400" : "text-stone-400"}`}
            >
              {current.amount_remaining_pln.toFixed(2)} zł
            </span>{" "}
            pozostało z {current.amount_total_pln.toFixed(2)} zł
          </p>
        )}

        <h3 className="mb-2 text-sm font-medium text-stone-500">Historia wykorzystania</h3>
        {redemptions === null ? (
          <p className="mb-4 text-sm text-stone-400">Wczytywanie…</p>
        ) : redemptions.length === 0 ? (
          <p className="mb-4 text-sm text-stone-400">Brak wpisów.</p>
        ) : (
          <div className="mb-4 max-h-40 space-y-1.5 overflow-y-auto">
            {redemptions.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-sm bg-stone-50 px-3 py-2 text-sm dark:bg-stone-800"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-stone-700 dark:text-stone-300">{r.note || "—"}</p>
                  <p className="text-xs text-stone-400">
                    {new Date(r.redeemed_at).toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </div>
                <p className="shrink-0 font-medium text-red-500">-{r.amount_pln.toFixed(2)} zł</p>
              </div>
            ))}
          </div>
        )}

        {current.amount_remaining_pln > 0 && (
          <>
            <h3 className="mb-2 text-sm font-medium text-stone-500">Dodaj wykorzystanie</h3>
            <div className="space-y-2">
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Kwota (zł)"
                className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
              />
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="np. wizyta 12.08"
                className="w-full rounded-sm border border-gold-200 px-3 py-2.5 text-base dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
              />
              {error && <p className="text-sm text-red-500">{error}</p>}
              <button
                onClick={submitRedeem}
                disabled={!amount || Number(amount) <= 0 || Number(amount) > current.amount_remaining_pln || saving}
                className="w-full rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
              >
                {saving ? "Zapisywanie…" : "Zapisz wykorzystanie"}
              </button>
            </div>
          </>
        )}

        {current.amount_remaining_pln <= 0 && error && <p className="mb-2 text-sm text-red-500">{error}</p>}

        <button
          onClick={removeVoucher}
          disabled={deleting}
          className="mb-2 w-full text-sm text-red-500 hover:underline disabled:opacity-40"
        >
          {deleting ? "Usuwanie…" : "Usuń voucher"}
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

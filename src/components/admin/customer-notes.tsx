"use client";

import { useEffect, useState, type FormEvent } from "react";
import { formatAdminDateTime } from "@/lib/admin";

type Note = {
  id: string;
  note: string;
  createdAt: string;
  author: { name: string | null; email: string } | null;
};

export function CustomerNotes({ customerId, canUpdate }: { customerId: string; canUpdate: boolean }) {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/customers/${customerId}/notes`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled) setNotes(Array.isArray(data?.items) ? data.items : []);
      })
      .catch(() => {
        if (!cancelled) setNotes([]);
      });
    return () => {
      cancelled = true;
    };
  }, [customerId]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const note = text.trim();
    if (!note) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/customers/${customerId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not save note.");
      setNotes((prev) => [data.item, ...(prev ?? [])]);
      setText("");
    } catch (err: any) {
      setError(err?.message || "Could not save note.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-[#0A0A0A]">Internal notes</h2>
      <p className="mt-1 text-sm text-stone-600">Visible to admins only. Notes record the author and timestamp.</p>

      {canUpdate ? (
        <form onSubmit={submit} className="mt-4">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Add a note about this customer..."
            className="w-full rounded-xl border border-[#ddd5c9] px-3 py-2 text-sm outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15"
          />
          {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
          <div className="mt-2 flex justify-end">
            <button
              type="submit"
              disabled={busy || !text.trim()}
              className="inline-flex h-10 items-center rounded-xl bg-[#0A0A0A] px-4 text-sm font-medium text-white disabled:opacity-60"
            >
              {busy ? "Saving..." : "Add note"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="mt-4 space-y-3">
        {notes === null ? (
          <p className="text-sm text-stone-500">Loading notes...</p>
        ) : notes.length === 0 ? (
          <p className="text-sm text-stone-500">No notes yet.</p>
        ) : (
          notes.map((n) => (
            <div key={n.id} className="rounded-xl border border-[#ece7de] p-3 text-sm">
              <p className="whitespace-pre-line text-stone-700">{n.note}</p>
              <p className="mt-2 text-xs text-stone-500">
                {formatAdminDateTime(new Date(n.createdAt))}
                {n.author ? ` • ${n.author.name || n.author.email}` : ""}
              </p>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

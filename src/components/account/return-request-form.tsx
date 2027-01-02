"use client";

import { useState } from "react";

export function ReturnRequestForm({ orderId }: { orderId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null); setMsg(null);
    const res = await fetch("/api/returns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, reason, details }) });
    const data = await res.json().catch(() => null);
    if (!res.ok) setErr(data?.error || "Could not submit request.");
    else { setMsg("Request submitted. Our team will review it."); setReason(""); setDetails(""); setOpen(false); }
    setBusy(false);
  }

  return (
    <div className="mt-6 rounded-2xl border border-[#e7e1d8] bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#0A0A0A]">Need help with this order?</h2>
          <p className="mt-1 text-xs text-stone-500">Request a return or report an issue.</p>
        </div>
        <button type="button" onClick={() => setOpen(v => !v)} className="rounded-full border border-[#d8d0c2] px-4 py-2 text-xs font-medium text-[#0A0A0A]">{open ? "Close" : "Request return/support"}</button>
      </div>
      {msg ? <p className="mt-3 text-sm text-emerald-700">{msg}</p> : null}
      {err ? <p className="mt-3 text-sm text-red-700">{err}</p> : null}
      {open ? (
        <form onSubmit={submit} className="mt-4 space-y-3">
          <label className="block"><span className="mb-1 block text-xs font-medium uppercase tracking-wider text-stone-500">Reason</span><input value={reason} onChange={(e)=>setReason(e.target.value)} required minLength={3} className="h-10 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm" placeholder="Wrong item, damaged, size issue..." /></label>
          <label className="block"><span className="mb-1 block text-xs font-medium uppercase tracking-wider text-stone-500">Details (optional)</span><textarea value={details} onChange={(e)=>setDetails(e.target.value)} className="min-h-24 w-full rounded-xl border border-[#ddd5c9] px-3 py-2 text-sm" placeholder="Tell us more..." /></label>
          <button type="submit" disabled={busy} className="h-10 rounded-xl bg-[#0A0A0A] px-4 text-sm font-medium text-white disabled:opacity-60">{busy ? "Submitting..." : "Submit request"}</button>
        </form>
      ) : null}
    </div>
  );
}

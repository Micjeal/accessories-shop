"use client";

import { useState } from "react";

export function PaymentProofForm({ orderId }: { orderId: string }) {
  const [momoReference, setMomoReference] = useState("");
  const [paymentProofNote, setPaymentProofNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null); setMsg(null);
    const res = await fetch(`/api/account/orders/${orderId}/payment`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ momoReference, paymentProofNote }) });
    const data = await res.json().catch(() => null);
    if (!res.ok) setErr(data?.error || "Could not submit.");
    else { setMsg("Payment details submitted. We’ll verify and update your order."); setMomoReference(""); setPaymentProofNote(""); }
    setBusy(false);
  }

  return (
    <div className="mt-6 rounded-2xl border border-[#e7e1d8] bg-white p-5">
      <h2 className="text-sm font-semibold text-[#0A0A0A]">Submit MoMo payment details</h2>
      <p className="mt-1 text-xs text-stone-500">If you paid via MTN/Airtel Money, send the transaction reference or note for verification.</p>
      {msg ? <p className="mt-3 text-sm text-emerald-700">{msg}</p> : null}
      {err ? <p className="mt-3 text-sm text-red-700">{err}</p> : null}
      <form onSubmit={submit} className="mt-4 space-y-3">
        <label className="block"><span className="mb-1 block text-xs font-medium uppercase tracking-wider text-stone-500">MoMo transaction/reference ID</span><input value={momoReference} onChange={(e)=>setMomoReference(e.target.value)} className="h-10 w-full rounded-xl border border-[#ddd5c9] px-3 text-sm" placeholder="e.g. 1234567890" /></label>
        <label className="block"><span className="mb-1 block text-xs font-medium uppercase tracking-wider text-stone-500">Note (optional)</span><textarea value={paymentProofNote} onChange={(e)=>setPaymentProofNote(e.target.value)} className="min-h-20 w-full rounded-xl border border-[#ddd5c9] px-3 py-2 text-sm" placeholder="Paid from 07xx..., name used, etc." /></label>
        <button type="submit" disabled={busy} className="h-10 rounded-xl bg-[#0A0A0A] px-4 text-sm font-medium text-white disabled:opacity-60">{busy ? "Submitting..." : "Submit payment details"}</button>
      </form>
    </div>
  );
}

"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function PaymentVerifyActions({ orderId, current }: { orderId: string; current: string }) {
  const router = useRouter();
  const [pending, setPending] = useState<"verify"|"reject"|null>(null);
  const [error, setError] = useState<string | null>(null);
  async function act(action: "verify"|"reject") {
    setPending(action); setError(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/payment`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) { setError(data?.error || "Could not update payment."); return; }
      router.refresh();
    } catch { setError("Network error."); } finally { setPending(null); }
  }
  return (
    <div>
      <p className="mb-2 text-xs text-stone-500">Current: <span className="font-medium text-[#0A0A0A]">{current}</span></p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending!==null} onClick={() => void act("verify")} className="rounded-full bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">Verify (PAID)</button>
        <button type="button" disabled={pending!==null} onClick={() => void act("reject")} className="rounded-full border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-60">Reject (FAILED)</button>
      </div>
      {error ? <p className="mt-2 text-xs text-red-700">{error}</p> : null}
    </div>
  );
}

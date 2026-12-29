"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = { reviewId: string };

export function ReviewModerationActions({ reviewId }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function setStatus(status: "APPROVED" | "REJECTED" | "PENDING") {
    if (pending) return;
    setPending(status);
    setError(null);
    try {
      const res = await fetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = typeof data === "object" && data !== null && typeof (data as { error?: unknown }).error === "string" ? (data as { error: string }).error : "Action failed.";
        setError(msg);
        return;
      }
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setPending(null);
    }
  }

  async function remove() {
    if (pending) return;
    if (!window.confirm("Delete this review permanently?")) return;
    setPending("DELETE");
    setError(null);
    try {
      const res = await fetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}`, { method: "DELETE" });
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = typeof data === "object" && data !== null && typeof (data as { error?: unknown }).error === "string" ? (data as { error: string }).error : "Delete failed.";
        setError(msg);
        return;
      }
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setPending(null);
    }
  }

  const btn = "inline-flex h-8 items-center justify-center rounded-lg border px-2.5 text-xs font-medium disabled:opacity-50";
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setStatus("APPROVED")} disabled={!!pending} className={`${btn} border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100`}>Approve</button>
        <button type="button" onClick={() => setStatus("REJECTED")} disabled={!!pending} className={`${btn} border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100`}>Reject</button>
        <button type="button" onClick={remove} disabled={!!pending} className={`${btn} border-red-200 bg-red-50 text-red-700 hover:bg-red-100`}>Delete</button>
      </div>
      {error ? <p className="mt-2 text-xs text-red-700">{error}</p> : null}
    </div>
  );
}

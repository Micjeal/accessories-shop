"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

export function VerifyEmailForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function verify() {
    setError(null); setMessage(null);
    if (!token) { setError("Verification link is missing a token."); return; }
    setPending(true);
    try {
      const res = await fetch("/api/auth/verify-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not verify email.");
      setMessage(data?.message || "Email verified.");
    } catch (e: any) {
      setError(e?.message || "Could not verify email.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="min-h-[70vh] bg-[#FAF7F0] px-4 py-12">
      <div className="mx-auto w-full max-w-md rounded-3xl border border-[#E8E2D5] bg-white p-6 shadow-sm sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8B7332]">Account</p>
        <h1 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-medium tracking-tight text-[#0D0C0A]">Verify email</h1>
        <p className="mt-3 text-sm leading-6 text-stone-600">Confirm your email address to finish setting up your account.</p>
        {!token ? <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">This verification link is missing a token.</p> : null}
        {error ? <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
        {message ? <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p> : null}
        <button type="button" onClick={() => void verify()} disabled={pending || !token} className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-full bg-[#0D0C0A] px-4 text-sm font-semibold text-white transition hover:bg-[#2a2520] disabled:opacity-60">
          {pending ? "Verifying..." : "Verify email"}
        </button>
        <p className="mt-6 text-sm text-stone-600"><Link href="/login" className="font-medium text-[#0D0C0A] underline decoration-[#8B7332] underline-offset-4">Go to login</Link></p>
      </div>
    </main>
  );
}

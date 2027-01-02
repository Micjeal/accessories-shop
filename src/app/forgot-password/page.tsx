"use client";

import Link from "next/link";
import { useState } from "react";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setMessage(null);
    const clean = email.trim().toLowerCase();
    if (!EMAIL_RE.test(clean)) { setError("Enter a valid email address."); return; }
    setPending(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: clean }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not start password reset.");
      setMessage(data?.message || "If an account exists for that email, a reset link has been sent.");
    } catch (err: any) {
      setError(err?.message || "Could not start password reset.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="min-h-[70vh] bg-[#FAF7F0] px-4 py-12">
      <div className="mx-auto w-full max-w-md rounded-3xl border border-[#E8E2D5] bg-white p-6 shadow-sm sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8B7332]">Account</p>
        <h1 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-medium tracking-tight text-[#0D0C0A]">Forgot password</h1>
        <p className="mt-3 text-sm leading-6 text-stone-600">Enter your email address and we&apos;ll send you a reset link.</p>

        {error ? <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
        {message ? <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p> : null}

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="forgot-email" className="mb-1.5 block text-sm font-medium text-[#2b2722]">Email address</label>
            <input
              id="forgot-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-12 w-full rounded-xl border border-[#D9D1C2] bg-[#FDFCFA] px-4 text-sm text-[#0D0C0A] outline-none transition placeholder:text-stone-400 focus:border-[#8B7332] focus:ring-2 focus:ring-[#8B7332]/12"
            />
          </div>
          <button type="submit" disabled={pending} className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#0D0C0A] px-4 text-sm font-semibold text-white transition hover:bg-[#2a2520] disabled:opacity-60">
            {pending ? "Sending link..." : "Send reset link"}
          </button>
        </form>

        <p className="mt-6 text-sm text-stone-600">
          Remembered it? <Link href="/login" className="font-medium text-[#0D0C0A] underline decoration-[#8B7332] underline-offset-4">Back to login</Link>
        </p>
      </div>
    </main>
  );
}

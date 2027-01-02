"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setMessage(null);
    if (!token) { setError("Reset link is missing or invalid."); return; }
    if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setPending(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not reset password.");
      setMessage(data?.message || "Password updated. You can now log in.");
      setPassword("");
      setConfirm("");
    } catch (err: any) {
      setError(err?.message || "Could not reset password.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="min-h-[70vh] bg-[#FAF7F0] px-4 py-12">
      <div className="mx-auto w-full max-w-md rounded-3xl border border-[#E8E2D5] bg-white p-6 shadow-sm sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8B7332]">Account</p>
        <h1 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-medium tracking-tight text-[#0D0C0A]">Set new password</h1>
        <p className="mt-3 text-sm leading-6 text-stone-600">Choose a new password for your account.</p>

        {!token ? <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">This reset link is missing a token. Please use the link from your email.</p> : null}
        {error ? <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
        {message ? <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p> : null}

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="reset-password" className="mb-1.5 block text-sm font-medium text-[#2b2722]">New password</label>
            <input id="reset-password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" className="h-12 w-full rounded-xl border border-[#D9D1C2] bg-[#FDFCFA] px-4 text-sm text-[#0D0C0A] outline-none transition placeholder:text-stone-400 focus:border-[#8B7332] focus:ring-2 focus:ring-[#8B7332]/12" />
          </div>
          <div>
            <label htmlFor="reset-password-confirm" className="mb-1.5 block text-sm font-medium text-[#2b2722]">Confirm new password</label>
            <input id="reset-password-confirm" type="password" autoComplete="new-password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat password" className="h-12 w-full rounded-xl border border-[#D9D1C2] bg-[#FDFCFA] px-4 text-sm text-[#0D0C0A] outline-none transition placeholder:text-stone-400 focus:border-[#8B7332] focus:ring-2 focus:ring-[#8B7332]/12" />
          </div>
          <button type="submit" disabled={pending || !token} className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#0D0C0A] px-4 text-sm font-semibold text-white transition hover:bg-[#2a2520] disabled:opacity-60">
            {pending ? "Updating password..." : "Reset password"}
          </button>
        </form>

        <p className="mt-6 text-sm text-stone-600">
          <Link href="/login" className="font-medium text-[#0D0C0A] underline decoration-[#8B7332] underline-offset-4">Back to login</Link>
        </p>
      </div>
    </main>
  );
}

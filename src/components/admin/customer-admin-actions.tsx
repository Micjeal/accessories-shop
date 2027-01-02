"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function CustomerAdminActions({
  customerId,
  isActive,
  emailVerified,
  canUpdate,
}: {
  customerId: string;
  isActive: boolean;
  emailVerified: boolean;
  canUpdate: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function run(action: string, fn: () => Promise<{ ok: boolean; message?: string; link?: string }>) {
    setBusy(action);
    setError(null);
    setNotice(null);
    try {
      const result = await fn();
      if (result.link) {
        try { await navigator.clipboard.writeText(result.link); } catch { /* ignore */ }
        setNotice(`${result.message ?? "Link generated."} Link copied to clipboard (dev mode).`);
      } else {
        setNotice(result.message ?? "Done.");
      }
      router.refresh();
    } catch (e: any) {
      setError(e?.message || "Action failed.");
    } finally {
      setBusy(null);
    }
  }

  async function toggleActive() {
    const res = await fetch(`/api/admin/users/${customerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !isActive }),
    });
    const data: any = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || "Could not update account status.");
    return { ok: true, message: isActive ? "Customer deactivated." : "Customer activated." };
  }

  async function sendResetLink() {
    const res = await fetch(`/api/admin/users/${customerId}/reset-link`, { method: "POST" });
    const data: any = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || "Could not send reset link.");
    return {
      ok: true,
      message: data?.emailed === false ? "Reset link created (email not configured)." : "Password reset link sent.",
      link: typeof data?.resetUrl === "string" ? data.resetUrl : undefined,
    };
  }

  async function resendVerification() {
    const res = await fetch(`/api/admin/users/${customerId}/resend-verification`, { method: "POST" });
    const data: any = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || "Could not send verification email.");
    return {
      ok: true,
      message: "Verification email sent.",
      link: typeof data?.verifyUrl === "string" ? data.verifyUrl : undefined,
    };
  }

  if (!canUpdate) return null;

  return (
    <div className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-[#0A0A0A]">Account actions</h2>
      <p className="mt-1 text-sm text-stone-600">
        Admins cannot set customer passwords — use the reset link flow instead.
      </p>
      {error ? <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      {notice ? <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void run("status", toggleActive)}
          className={`inline-flex h-10 items-center rounded-xl px-4 text-sm font-medium disabled:opacity-60 ${
            isActive
              ? "border border-red-200 bg-white text-red-700 hover:bg-red-50"
              : "border border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50"
          }`}
        >
          {busy === "status" ? "Working..." : isActive ? "Deactivate customer" : "Activate customer"}
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void run("reset", sendResetLink)}
          className="inline-flex h-10 items-center rounded-xl border border-[#d8d0c2] bg-white px-4 text-sm font-medium text-stone-700 hover:bg-[#FAF7F2] disabled:opacity-60"
        >
          {busy === "reset" ? "Sending..." : "Send password reset link"}
        </button>
        {!emailVerified ? (
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void run("verify", resendVerification)}
            className="inline-flex h-10 items-center rounded-xl border border-[#d8d0c2] bg-white px-4 text-sm font-medium text-stone-700 hover:bg-[#FAF7F2] disabled:opacity-60"
          >
            {busy === "verify" ? "Sending..." : "Resend verification email"}
          </button>
        ) : null}
      </div>
    </div>
  );
}

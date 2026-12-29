"use client";
import { useState, type FormEvent } from "react";

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setError(null); setMessage(null);
    setPending(true);
    try {
      const res = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const data: any = await res.json().catch(() => null);
      if (!res.ok) { setError(data?.error ?? "Could not subscribe."); return; }
      setMessage(data?.message ?? "Thanks! You're on the list.");
      setEmail("");
    } catch { setError("Network error. Please try again."); } finally { setPending(false); }
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-2">
      <label htmlFor="footer-newsletter-email" className="sr-only">Email address</label>
      <div className="flex gap-2">
        <input id="footer-newsletter-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required className="h-10 min-w-0 flex-1 rounded-full border border-[#d8d0c2] bg-white px-4 text-sm text-[#0A0A0A] outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15" />
        <button type="submit" disabled={pending} className="inline-flex h-10 shrink-0 items-center rounded-full bg-[#0A0A0A] px-4 text-sm font-medium text-white hover:bg-[#2a2520] disabled:bg-stone-300">{pending ? "..." : "Join"}</button>
      </div>
      {error ? <p role="status" className="text-xs text-red-700">{error}</p> : null}
      {message ? <p role="status" className="text-xs text-emerald-700">{message}</p> : null}
    </form>
  );
}

"use client";

import { useState } from "react";

export function ContactForm() {
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Could not send message. Please try again.");
        return;
      }
      setSuccess(data?.message || "Message sent. We’ll get back to you soon.");
      setForm({ name: "", email: "", phone: "", subject: "", message: "" });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const input = "h-11 w-full rounded-xl border border-[#ddd5c9] bg-white px-3 text-sm text-[#0A0A0A] outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15";

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
      {success ? <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</div> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-stone-700">Name</span>
          <input className={input} value={form.name} onChange={(e) => set("name", e.target.value)} required minLength={2} placeholder="Your name" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-stone-700">Email</span>
          <input type="email" className={input} value={form.email} onChange={(e) => set("email", e.target.value)} required placeholder="you@example.com" />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-stone-700">Phone <span className="font-normal text-stone-500">(optional)</span></span>
          <input className={input} value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="07..." />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-stone-700">Subject <span className="font-normal text-stone-500">(optional)</span></span>
          <input className={input} value={form.subject} onChange={(e) => set("subject", e.target.value)} placeholder="Order help, delivery, etc." />
        </label>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-stone-700">Message</span>
        <textarea
          className="min-h-32 w-full rounded-xl border border-[#ddd5c9] bg-white px-3 py-2.5 text-sm text-[#0A0A0A] outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15"
          value={form.message}
          onChange={(e) => set("message", e.target.value)}
          required
          minLength={5}
          maxLength={2000}
          placeholder="How can we help?"
        />
      </label>

      <button type="submit" disabled={busy} className="inline-flex h-11 items-center justify-center rounded-full bg-[#0A0A0A] px-6 text-sm font-semibold text-white hover:bg-[#2a2520] disabled:opacity-60">
        {busy ? "Sending..." : "Send message"}
      </button>
    </form>
  );
}

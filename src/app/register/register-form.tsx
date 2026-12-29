"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputClass =
  "h-12 w-full rounded-xl border border-[#d8d0c2] bg-white px-4 text-sm text-[#0A0A0A] outline-none transition placeholder:text-stone-400 focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15";

export function RegisterForm() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Enter your full name (at least 2 characters).");
      return;
    }
    if (!EMAIL_RE.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setPending(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, password }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setError(
          typeof data?.error === "string"
            ? data.error
            : "Unable to create your account. Please try again.",
        );
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-[2rem] border border-[#e7e1d8] bg-white p-7 shadow-[0_12px_40px_rgba(10,10,10,0.05)] sm:p-9">
      <div className="mb-7 text-center">
        <p className="mx-auto inline-flex items-center gap-2 font-serif text-2xl text-[#0A0A0A]">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0A0A0A] text-xs font-semibold text-[#C9A24B]">A</span>
          Accessories <span className="text-[#9a7a32]">Shop</span>
        </p>
        <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Join the shop</p>
        <h1 className="mt-3 font-serif text-3xl tracking-tight text-[#0A0A0A]">Create your account</h1>
        <p className="mt-2 text-sm text-stone-600">Save your details and follow your orders.</p>
      </div>

      {error ? (
        <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-stone-800">Full name</label>
          <input id="name" name="name" type="text" autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} placeholder="Jane Doe" className={inputClass} />
        </div>

        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-stone-800">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className={inputClass} />
        </div>

        <div>
          <label htmlFor="phone" className="mb-1.5 block text-sm font-medium text-stone-800">Phone <span className="font-normal text-stone-500">(optional)</span></label>
          <input id="phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+256 7XX XXX XXX" className={inputClass} />
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-stone-800">Password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" className={inputClass} />
          <p className="mt-1.5 text-xs text-stone-500">Use at least 8 characters.</p>
        </div>

        <button type="submit" disabled={pending} className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#0A0A0A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#2a2520] disabled:cursor-not-allowed disabled:opacity-60">
          {pending ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="mt-7 text-center text-sm text-stone-600">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-[#0A0A0A] underline decoration-[#C9A24B] underline-offset-4 hover:text-[#8a6722]">
          Login
        </Link>
      </p>
    </div>
  );
}
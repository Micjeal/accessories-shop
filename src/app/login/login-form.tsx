"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

const ADMIN_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MANAGER", "STAFF"]);

/**
 * Only allow same-origin, path-relative redirects. Rejects absolute URLs,
 * protocol-relative URLs ("//evil.com"), backslash tricks, and auth pages.
 */
function getSafeNext(next: string | null): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  if (/[\u0000-\u001f\u007f]/.test(next)) return null;

  try {
    const url = new URL(next, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    if (url.pathname === "/login" || url.pathname === "/register") return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }

    setPending(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setError(
          typeof data?.error === "string"
            ? data.error
            : "Unable to log in. Please try again.",
        );
        return;
      }

      const roleName: string | undefined = data?.role?.name;
      const isAdminRole = roleName ? ADMIN_ROLES.has(roleName) : false;
      const isCustomer = roleName === "CUSTOMER";

      let destination = isAdminRole ? "/admin" : "/";

      const safeNext = getSafeNext(searchParams.get("next"));
      const nextIsAdminArea =
        safeNext === "/admin" || (safeNext?.startsWith("/admin/") ?? false);

      if (safeNext && !(isCustomer && nextIsAdminArea)) {
        destination = safeNext;
      }

      router.replace(destination);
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
        <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Welcome back</p>
        <h1 className="mt-3 font-serif text-3xl tracking-tight text-[#0A0A0A]">Log in to your account</h1>
        <p className="mt-2 text-sm text-stone-600">Track orders and manage your shopping.</p>
      </div>

      {error ? (
        <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-stone-800">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className="h-12 w-full rounded-xl border border-[#d8d0c2] bg-white px-4 text-sm text-[#0A0A0A] outline-none transition placeholder:text-stone-400 focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15" />
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-stone-800">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" className="h-12 w-full rounded-xl border border-[#d8d0c2] bg-white px-4 text-sm text-[#0A0A0A] outline-none transition placeholder:text-stone-400 focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15" />
        </div>

        <button type="submit" disabled={pending} className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#0A0A0A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#2a2520] disabled:cursor-not-allowed disabled:opacity-60">
          {pending ? "Logging in..." : "Log in"}
        </button>
      </form>

      <p className="mt-7 text-center text-sm text-stone-600">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="font-medium text-[#0A0A0A] underline decoration-[#C9A24B] underline-offset-4 hover:text-[#8a6722]">
          Register
        </Link>
      </p>
    </div>
  );
}
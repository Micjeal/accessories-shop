"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type DiscountType = "PERCENT" | "FIXED";

export type DiscountFormInitial = {
  code: string;
  description: string;
  type: DiscountType;
  value: string;
  minOrderTotal: string;
  maxDiscount: string;
  startsAt: string; // datetime-local value
  endsAt: string;
  usageLimit: string;
  isActive: boolean;
};

type Props = {
  mode: "create" | "edit";
  discountId?: string;
  initial: DiscountFormInitial;
  canDelete?: boolean;
};

const inputClass =
  "w-full rounded-lg border border-[#d8d0c2] bg-white px-3 py-2 text-sm text-[#0A0A0A] shadow-sm outline-none transition placeholder:text-stone-400 focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500";
const labelClass = "block text-xs font-medium uppercase tracking-wider text-stone-500";

function toIntOrNull(value: string): number | null {
  const t = value.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function toIsoOrNull(localValue: string): string | null {
  const t = localValue.trim();
  if (!t) return null;
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function DiscountForm({ mode, discountId, initial, canDelete = false }: Props) {
  const router = useRouter();
  const [code, setCode] = useState(initial.code);
  const [description, setDescription] = useState(initial.description);
  const [type, setType] = useState<DiscountType>(initial.type);
  const [value, setValue] = useState(initial.value);
  const [minOrderTotal, setMinOrderTotal] = useState(initial.minOrderTotal);
  const [maxDiscount, setMaxDiscount] = useState(initial.maxDiscount);
  const [startsAt, setStartsAt] = useState(initial.startsAt);
  const [endsAt, setEndsAt] = useState(initial.endsAt);
  const [usageLimit, setUsageLimit] = useState(initial.usageLimit);
  const [isActive, setIsActive] = useState(initial.isActive);

  const [pending, setPending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setError(null);
    setNotice(null);

    const payload = {
      code: code.trim().toUpperCase(),
      description: description.trim() || null,
      type,
      value: toIntOrNull(value),
      minOrderTotal: toIntOrNull(minOrderTotal),
      maxDiscount: type === "PERCENT" ? toIntOrNull(maxDiscount) : null,
      startsAt: toIsoOrNull(startsAt),
      endsAt: toIsoOrNull(endsAt),
      usageLimit: toIntOrNull(usageLimit),
      isActive,
    };

    setPending(true);
    try {
      const url = mode === "create" ? "/api/admin/discounts" : `/api/admin/discounts/${encodeURIComponent(discountId ?? "")}`;
      const method = mode === "create" ? "POST" : "PATCH";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const msg =
          typeof data === "object" && data !== null && typeof (data as { error?: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Could not save discount.";
        setError(msg);
        return;
      }
      router.push("/admin/discounts?saved=1");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPending(false);
    }
  }

  async function handleDelete() {
    if (!discountId || deleting) return;
    const ok = window.confirm(
      "Delete this discount? If it has redemptions it will be deactivated instead to preserve order history.",
    );
    if (!ok) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/discounts/${encodeURIComponent(discountId)}`, { method: "DELETE" });
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const msg =
          typeof data === "object" && data !== null && typeof (data as { error?: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Could not delete discount.";
        setError(msg);
        return;
      }
      const d = typeof data === "object" && data !== null ? (data as Record<string, unknown>) : null;
      if (d?.deactivated) {
        setNotice(typeof d.message === "string" ? d.message : "Discount was deactivated (it has redemptions).");
        setIsActive(false);
        router.refresh();
        return;
      }
      router.push("/admin/discounts?deleted=1");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      ) : null}
      {notice ? (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{notice}</div>
      ) : null}

      <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-[#0A0A0A]">Discount details</h2>
        <p className="mt-1 text-xs text-stone-500">Codes are stored uppercase. Percent discounts are capped at 90%.</p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="code" className={labelClass}>Code *</label>
            <input id="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required minLength={3} maxLength={30} placeholder="SAVE10" className={`${inputClass} mt-1.5 font-mono`} />
            <p className="mt-1 text-xs text-stone-500">3–30 chars: A–Z, 0–9, _ or -.</p>
          </div>
          <div>
            <label htmlFor="type" className={labelClass}>Type *</label>
            <select id="type" value={type} onChange={(e) => setType(e.target.value as DiscountType)} className={`${inputClass} mt-1.5`}>
              <option value="PERCENT">Percent (%)</option>
              <option value="FIXED">Fixed amount (UGX)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="description" className={labelClass}>Description (optional)</label>
            <input id="description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder="e.g. New customer 10% off" className={`${inputClass} mt-1.5`} />
          </div>
          <div>
            <label htmlFor="value" className={labelClass}>{type === "PERCENT" ? "Percent value (1-90) *" : "Fixed value (UGX) *"}</label>
            <input id="value" type="number" inputMode="numeric" min={1} max={type === "PERCENT" ? 90 : undefined} step={1} value={value} onChange={(e) => setValue(e.target.value)} required className={`${inputClass} mt-1.5`} />
          </div>
          <div>
            <label htmlFor="minOrderTotal" className={labelClass}>Minimum order total (UGX)</label>
            <input id="minOrderTotal" type="number" inputMode="numeric" min={0} step={1} value={minOrderTotal} onChange={(e) => setMinOrderTotal(e.target.value)} placeholder="Optional" className={`${inputClass} mt-1.5`} />
          </div>
          <div>
            <label htmlFor="maxDiscount" className={labelClass}>Max discount cap (UGX, percent only)</label>
            <input id="maxDiscount" type="number" inputMode="numeric" min={1} step={1} value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value)} placeholder={type === "PERCENT" ? "Optional cap" : "Not used for fixed discounts"} disabled={type !== "PERCENT"} className={`${inputClass} mt-1.5`} />
          </div>
          <div>
            <label htmlFor="usageLimit" className={labelClass}>Usage limit</label>
            <input id="usageLimit" type="number" inputMode="numeric" min={1} step={1} value={usageLimit} onChange={(e) => setUsageLimit(e.target.value)} placeholder="Optional (unlimited)" className={`${inputClass} mt-1.5`} />
          </div>
          <div>
            <label htmlFor="startsAt" className={labelClass}>Starts at</label>
            <input id="startsAt" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className={`${inputClass} mt-1.5`} />
          </div>
          <div>
            <label htmlFor="endsAt" className={labelClass}>Ends at</label>
            <input id="endsAt" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className={`${inputClass} mt-1.5`} />
          </div>
        </div>

        <label className="mt-5 flex items-center gap-3 text-sm text-stone-700">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 rounded border-stone-300 text-[#0A0A0A] focus:ring-[#C9A24B]/30" />
          <span>Active (can be applied at checkout when within dates/limits)</span>
        </label>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending || deleting} className="inline-flex h-11 items-center justify-center rounded-full bg-[#0A0A0A] px-6 text-sm font-semibold text-white transition hover:bg-[#2a2520] disabled:cursor-not-allowed disabled:bg-stone-300">
          {pending ? "Saving..." : mode === "create" ? "Create discount" : "Save changes"}
        </button>
        <Link href="/admin/discounts" className="inline-flex h-11 items-center justify-center rounded-full border border-[#d8d0c2] px-6 text-sm font-medium text-[#0A0A0A] hover:border-[#0A0A0A]">
          Cancel
        </Link>
        {mode === "edit" && canDelete ? (
          <button type="button" onClick={handleDelete} disabled={pending || deleting} className="ml-auto inline-flex h-11 items-center justify-center rounded-full border border-red-200 bg-red-50 px-5 text-sm font-medium text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60">
            {deleting ? "Deleting..." : "Delete discount"}
          </button>
        ) : null}
      </div>

      {mode === "edit" ? (
        <p className="text-xs text-stone-500">Delete is safe for used discounts: if redemptions exist, the discount is deactivated instead of removed so order history stays intact.</p>
      ) : null}
    </form>
  );
}

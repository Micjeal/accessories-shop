"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABELS,
  UPDATABLE_ORDER_STATUSES,
} from "@/lib/order-status";

type OrderControlsProps = {
  orderId: string;
  status: string;
  paymentStatus: string;
  canUpdate: boolean;
  canDelete: boolean;
};

const selectClass =
  "h-10 w-full rounded-lg border border-[#d8d0c2] bg-white px-3 text-sm text-[#0A0A0A] outline-none focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500";

export function OrderControls({
  orderId,
  status: initialStatus,
  paymentStatus: initialPaymentStatus,
  canUpdate,
  canDelete,
}: OrderControlsProps) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [paymentStatus, setPaymentStatus] = useState(initialPaymentStatus);
  const [pending, setPending] = useState<"update" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setStatus(initialStatus);
    setPaymentStatus(initialPaymentStatus);
  }, [initialStatus, initialPaymentStatus]);

  const busy = pending !== null;

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setPending("update");
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, paymentStatus }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(typeof data?.error === "string" ? data.error : "Could not update the order.");
        setPending(null);
        return;
      }
      setMessage(
        data?.stockRestored
          ? "Order updated. Stock was restored for the cancelled items."
          : "Order updated.",
      );
      setPending(null);
      router.refresh();
    } catch {
      setError("Could not update the order. Check your connection and try again.");
      setPending(null);
    }
  }

  async function handleDelete() {
    if (
      !window.confirm(
        "Delete this cancelled order permanently? Its order items will be removed too. Stock is not restored again because it was already restored when the order was cancelled.",
      )
    ) {
      return;
    }
    setError(null);
    setMessage(null);
    setPending("delete");
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(typeof data?.error === "string" ? data.error : "Could not delete the order.");
        setPending(null);
        return;
      }
      router.push("/admin/orders");
      router.refresh();
    } catch {
      setError("Could not delete the order. Check your connection and try again.");
      setPending(null);
    }
  }

  if (!canUpdate && !canDelete) return null;

  return (
    <section className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-base font-semibold tracking-tight text-[#0A0A0A]">Manage order</h2>
      <p className="mt-1 text-sm text-stone-600">
        Cancelling restores stock for every item once. A cancelled order cannot be reopened.
      </p>

      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}
      {message ? (
        <div
          role="status"
          className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {message}
        </div>
      ) : null}

      {canUpdate ? (
        <form onSubmit={handleUpdate} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="order-status"
              className="block text-xs font-medium uppercase tracking-wider text-stone-500"
            >
              Order status
            </label>
            <select
              id="order-status"
              name="status"
              className={`${selectClass} mt-1.5`}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              disabled={busy}
            >
              {UPDATABLE_ORDER_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {ORDER_STATUS_LABELS[value] ?? value}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="order-payment-status"
              className="block text-xs font-medium uppercase tracking-wider text-stone-500"
            >
              Payment status
            </label>
            <select
              id="order-payment-status"
              name="paymentStatus"
              className={`${selectClass} mt-1.5`}
              value={paymentStatus}
              onChange={(event) => setPaymentStatus(event.target.value)}
              disabled={busy}
            >
              {PAYMENT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {PAYMENT_STATUS_LABELS[value] ?? value}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#0A0A0A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#2a2520] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending === "update" ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      ) : null}

      {canDelete ? (
        <div className="mt-5 border-t border-[#e7e1d8] pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDelete}
              disabled={busy || initialStatus !== "CANCELLED"}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-red-300 bg-white px-4 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending === "delete" ? "Deleting…" : "Delete order"}
            </button>
            {initialStatus !== "CANCELLED" ? (
              <p className="text-xs text-stone-500">
                Only cancelled orders can be deleted. Cancel this order first (order:delete
                permission required).
              </p>
            ) : (
              <p className="text-xs text-stone-500">
                This order is cancelled and can be permanently deleted.
              </p>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useCart } from "@/lib/cart";
import { formatUGX } from "@/lib/format";
import { ProductImage } from "@/components/product-image";
import {
  saveOrderSuccessSnapshot,
  type OrderSuccessItem,
} from "@/lib/order-success";
import { normalizeUgandaPhone, UGANDA_PHONE_HINT } from "@/lib/phone";

type SavedAddress = { id: string; label: string | null; fullName: string; phone: string; city: string; area: string | null; addressLine: string; isDefault: boolean };
type CheckoutViewProps = {
  defaultName: string;
  defaultPhone: string;
  accountEmail: string | null;
  deliveryFee: number;
  deliveryKampalaFee: number | null;
  deliveryUpcountryFee: number | null;
  freeDeliveryThreshold: number | null;
  deliveryNote: string | null;
  estimatedDeliveryDays: string | null;
  paymentInstructions: string | null;
  codEnabled: boolean;
  mtnNumber: string | null;
  mtnName: string | null;
  airtelNumber: string | null;
  airtelName: string | null;
  savedAddresses: SavedAddress[];
};

function parseSuccessItems(raw: unknown): OrderSuccessItem[] {
  if (!Array.isArray(raw)) return [];
  const items: OrderSuccessItem[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    if (
      typeof item.productName === "string" &&
      typeof item.variantLabel === "string" &&
      typeof item.unitPrice === "number" &&
      Number.isFinite(item.unitPrice) &&
      typeof item.quantity === "number" &&
      Number.isInteger(item.quantity) &&
      typeof item.lineTotal === "number" &&
      Number.isFinite(item.lineTotal)
    ) {
      items.push({
        productName: item.productName,
        variantLabel: item.variantLabel,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        lineTotal: item.lineTotal,
      });
    }
  }
  return items;
}

function CheckoutSkeleton() {
  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-4 rounded-2xl border border-[#e7e1d8] bg-white p-5 sm:p-6">
        <div className="h-5 w-40 animate-pulse rounded bg-[#efe9df]" />
        <div className="h-11 w-full animate-pulse rounded-lg bg-[#f6f2ea]" />
        <div className="h-11 w-full animate-pulse rounded-lg bg-[#f6f2ea]" />
        <div className="h-24 w-full animate-pulse rounded-lg bg-[#f6f2ea]" />
        <div className="h-11 w-36 animate-pulse rounded-full bg-[#efe9df]" />
      </div>
      <div className="h-64 rounded-2xl border border-[#e7e1d8] bg-white p-5">
        <div className="h-5 w-32 animate-pulse rounded bg-[#efe9df]" />
        <div className="mt-5 space-y-3">
          <div className="h-12 w-full animate-pulse rounded bg-[#f6f2ea]" />
          <div className="h-12 w-full animate-pulse rounded bg-[#f6f2ea]" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-[#f6f2ea]" />
        </div>
      </div>
    </div>
  );
}

const inputClass =
  "h-12 w-full rounded-xl border border-[#d8d0c2] bg-white px-4 text-sm text-[#0A0A0A] outline-none transition placeholder:text-stone-400 focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15 disabled:bg-stone-50 disabled:text-stone-500";

type AppliedDiscount = {
  code: string;
  description: string | null;
  subtotal: number;
  discountAmount: number;
  total: number;
};

export function CheckoutView({ defaultName, defaultPhone, accountEmail, deliveryFee, deliveryKampalaFee, deliveryUpcountryFee, freeDeliveryThreshold, deliveryNote, estimatedDeliveryDays, paymentInstructions, codEnabled, mtnNumber, mtnName, airtelNumber, airtelName, savedAddresses }: CheckoutViewProps) {
  const { items, hydrated, totalPrice, clearCart } = useCart();
  const router = useRouter();

  const [customerName, setCustomerName] = useState(defaultName);
  const [phone, setPhone] = useState(defaultPhone);
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const [discountCodeInput, setDiscountCodeInput] = useState("");
  const [appliedDiscount, setAppliedDiscount] = useState<AppliedDiscount | null>(null);
  const [discountError, setDiscountError] = useState<string | null>(null);
  const [discountPending, setDiscountPending] = useState(false);
  const [deliveryZone, setDeliveryZone] = useState<"" | "KAMPALA" | "UPCOUNTRY">("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "MTN_MOMO" | "AIRTEL_MONEY">("COD");
  const [transactionId, setTransactionId] = useState("");

  const hasZoneChoice = deliveryKampalaFee !== null || deliveryUpcountryFee !== null;
  const selectedDeliveryFee = (() => {
    let fee = deliveryFee;
    if (deliveryZone === "KAMPALA" && deliveryKampalaFee !== null) fee = deliveryKampalaFee;
    if (deliveryZone === "UPCOUNTRY" && deliveryUpcountryFee !== null) fee = deliveryUpcountryFee;
    const base = appliedDiscount ? appliedDiscount.total : totalPrice;
    if (freeDeliveryThreshold !== null && base >= freeDeliveryThreshold) fee = 0;
    return Math.max(0, fee);
  })();

  // If cart contents change, a previously validated discount may no longer match.
  useEffect(() => {
    setAppliedDiscount(null);
    setDiscountError(null);
  }, [items]);

  async function handleApplyDiscount() {
    if (discountPending) return;
    setDiscountError(null);

    const code = discountCodeInput.trim().toUpperCase();
    if (!code) {
      setDiscountError("Enter a discount code.");
      return;
    }
    if (items.length === 0) {
      setDiscountError("Add items to your cart before applying a discount.");
      return;
    }

    setDiscountPending(true);
    try {
      const response = await fetch("/api/discounts/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
        }),
      });
      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          typeof data === "object" && data !== null && typeof (data as { error?: unknown }).error === "string"
            ? (data as { error: string }).error
            : "This discount code could not be applied.";
        setAppliedDiscount(null);
        setDiscountError(message);
        return;
      }
      const result = typeof data === "object" && data !== null ? (data as Record<string, unknown>) : null;
      if (
        !result ||
        result.ok !== true ||
        typeof result.code !== "string" ||
        typeof result.subtotal !== "number" ||
        typeof result.discountAmount !== "number" ||
        typeof result.total !== "number"
      ) {
        setAppliedDiscount(null);
        setDiscountError("Could not apply discount code. Please try again.");
        return;
      }
      setAppliedDiscount({
        code: result.code,
        description: typeof result.description === "string" ? result.description : null,
        subtotal: result.subtotal,
        discountAmount: result.discountAmount,
        total: result.total,
      });
      setDiscountCodeInput(result.code);
      setDiscountError(null);
    } catch {
      setAppliedDiscount(null);
      setDiscountError("Network error. Please check your connection and try again.");
    } finally {
      setDiscountPending(false);
    }
  }

  function handleRemoveDiscount() {
    setAppliedDiscount(null);
    setDiscountError(null);
    setDiscountCodeInput("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);

    if (items.length === 0) {
      setError("Your cart is empty. Add an item before checking out.");
      return;
    }

    const cleanName = customerName.trim();
    if (!cleanName) {
      setError("Enter your full name.");
      return;
    }

    const cleanAddress = address.trim();
    if (!cleanAddress) {
      setError("Enter your delivery address.");
      return;
    }

    const normalizedPhone = normalizeUgandaPhone(phone);
    if (!normalizedPhone) {
      setError(UGANDA_PHONE_HINT);
      return;
    }

    const cleanNote = note.trim();

    setPending(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: cleanName,
          phone: normalizedPhone,
          address: cleanAddress,
          ...(cleanNote ? { note: cleanNote } : {}),
          ...(appliedDiscount?.code ? { discountCode: appliedDiscount.code } : {}),
          ...(deliveryZone ? { deliveryZone } : {}),
          paymentMethod,
          ...(transactionId.trim() ? { transactionId: transactionId.trim() } : {}),
          items: items.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        }),
      });
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof (data as { error?: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Could not place your order. Please try again.";
        setError(message);
        return;
      }

      const result =
        typeof data === "object" && data !== null ? (data as Record<string, unknown>) : null;
      const orderId = result && typeof result.orderId === "string" ? result.orderId : "";
      const total = result && typeof result.total === "number" ? result.total : NaN;

      if (!orderId || !Number.isFinite(total)) {
        setError("Unexpected response from the server. Please try again.");
        return;
      }

      const serverItems = parseSuccessItems(result?.items);
      const snapshotItems: OrderSuccessItem[] =
        serverItems.length > 0
          ? serverItems
          : items.map((item) => ({
              productName: item.productName,
              variantLabel: item.variantLabel,
              unitPrice: item.price,
              quantity: item.quantity,
              lineTotal: item.price * item.quantity,
            }));

      const subtotal =
        result && typeof result.subtotal === "number" && Number.isFinite(result.subtotal)
          ? result.subtotal
          : total;
      const discountAmount =
        result && typeof result.discountAmount === "number" && Number.isFinite(result.discountAmount)
          ? result.discountAmount
          : 0;
      const discountCode =
        result && typeof result.discountCode === "string" ? result.discountCode : null;

      saveOrderSuccessSnapshot({
        orderId,
        orderNumber:
          result && typeof result.orderNumber === "string" ? result.orderNumber : undefined,
        subtotal,
        discountCode,
        discountAmount,
        total,
        status: "PENDING",
        paymentStatus: "UNPAID",
        items: snapshotItems,
        createdAt: new Date().toISOString(),
      });

      clearCart();
      router.push(`/order-success/${encodeURIComponent(orderId)}`);
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="max-w-2xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Almost there</p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#0A0A0A] sm:text-5xl">Checkout</h1>
        <p className="mt-3 text-sm leading-7 text-stone-600 sm:text-base">
          Confirm your delivery details and place your order. Our shop will call to confirm and arrange payment.
        </p>
      </header>

      {!hydrated ? (
        <CheckoutSkeleton />
      ) : items.length === 0 ? (
        <div className="mt-10 rounded-[2rem] border border-dashed border-[#d8d0c2] bg-white px-6 py-16 text-center">
          <h2 className="font-serif text-2xl text-[#0A0A0A]">Your cart is empty</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-stone-600">Add a product to your cart before checking out.</p>
          <Link href="/" className="mt-7 inline-flex h-12 items-center justify-center rounded-full bg-[#0A0A0A] px-7 text-sm font-semibold text-white transition-colors hover:bg-[#2a2520]">
            Continue shopping
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section className="rounded-[2rem] border border-[#e7e1d8] bg-white p-5 shadow-[0_1px_2px_rgba(10,10,10,0.04)] sm:p-7">
            <div className="mb-6 rounded-2xl border border-[#ece6db] bg-[#FAF7F2] px-4 py-4 text-sm text-stone-600">
              {accountEmail ? (
                <>Signed in as <span className="font-medium text-[#0A0A0A]">{accountEmail}</span>. This order will be saved to your account.</>
              ) : (
                <>Checking out as a guest.{" "}
                  <Link href="/login?next=/checkout" className="font-medium text-[#0A0A0A] underline decoration-[#C9A24B] underline-offset-4 hover:text-[#8a6722]">Log in</Link>{" "}
                  if you want this order saved to your account.</>
              )}
            </div>

            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8a6722]">Delivery details</p>
            <h2 className="mt-2 font-serif text-2xl text-[#0A0A0A]">Where should we deliver?</h2>

            {error ? (
              <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
              <div>
                <label htmlFor="customerName" className="mb-1.5 block text-sm font-medium text-stone-800">Full name</label>
                <input id="customerName" name="customerName" type="text" autoComplete="name" required value={customerName} onChange={(event) => setCustomerName(event.target.value)} disabled={pending} placeholder="e.g. Sarah Nakato" className={inputClass} />
              </div>

              <div>
                <label htmlFor="phone" className="mb-1.5 block text-sm font-medium text-stone-800">Phone number</label>
                <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required value={phone} onChange={(event) => setPhone(event.target.value)} disabled={pending} placeholder="0700 123 456 or +256 700 123 456" aria-describedby="phone-help" className={inputClass} />
                <p id="phone-help" className="mt-2 text-xs leading-5 text-stone-500">
                  Ugandan mobile number starting with 07 or +256. We&apos;ll call this number to confirm your order and arrange MoMo payment.
                </p>
              </div>

              <div>
                <label htmlFor="address" className="mb-1.5 block text-sm font-medium text-stone-800">Delivery address</label>
                <textarea id="address" name="address" rows={3} autoComplete="street-address" required value={address} onChange={(event) => setAddress(event.target.value)} disabled={pending} placeholder="Area, street, landmark or building" className="w-full rounded-xl border border-[#d8d0c2] bg-white px-4 py-3 text-sm text-[#0A0A0A] outline-none transition placeholder:text-stone-400 focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15 disabled:bg-stone-50 disabled:text-stone-500" />
              </div>

              <div>
                <label htmlFor="note" className="mb-1.5 block text-sm font-medium text-stone-800">Order note <span className="font-normal text-stone-500">(optional)</span></label>
                <textarea id="note" name="note" rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} disabled={pending} placeholder="Anything else we should know for delivery?" className="w-full rounded-xl border border-[#d8d0c2] bg-white px-4 py-3 text-sm text-[#0A0A0A] outline-none transition placeholder:text-stone-400 focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15 disabled:bg-stone-50 disabled:text-stone-500" />
              </div>

              {hasZoneChoice ? (
                <div>
                  <label htmlFor="deliveryZone" className="mb-1.5 block text-sm font-medium text-stone-800">Delivery area</label>
                  <select id="deliveryZone" value={deliveryZone} onChange={(e) => setDeliveryZone(e.target.value as "" | "KAMPALA" | "UPCOUNTRY")} disabled={pending} className={inputClass}>
                    <option value="">Select delivery area (optional)</option>
                    {deliveryKampalaFee !== null ? <option value="KAMPALA">Kampala ({deliveryKampalaFee === 0 ? "Free" : formatUGX(deliveryKampalaFee)})</option> : null}
                    {deliveryUpcountryFee !== null ? <option value="UPCOUNTRY">Upcountry ({deliveryUpcountryFee === 0 ? "Free" : formatUGX(deliveryUpcountryFee)})</option> : null}
                  </select>
                  {freeDeliveryThreshold !== null ? <p className="mt-1.5 text-xs text-stone-500">Free delivery for orders from {formatUGX(freeDeliveryThreshold)}.</p> : null}
                  {deliveryNote ? <p className="mt-1.5 text-xs text-stone-500">{deliveryNote}</p> : null}
                  {estimatedDeliveryDays ? <p className="mt-1 text-xs text-stone-500">Estimated delivery: {estimatedDeliveryDays}</p> : null}
                </div>
              ) : (deliveryNote || estimatedDeliveryDays) ? (
                <div className="rounded-xl border border-[#efe9df] bg-[#FAF7F2] px-4 py-3 text-xs text-stone-600">
                  {deliveryNote ? <p>{deliveryNote}</p> : null}
                  {estimatedDeliveryDays ? <p className={deliveryNote ? "mt-1" : ""}>Estimated delivery: {estimatedDeliveryDays}</p> : null}
                </div>
              ) : null}

              <div className="rounded-2xl border border-[#eadcae] bg-[#FBF6E8] px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8a6722]">Payment</p>
                <div className="mt-2 space-y-1 text-sm leading-6 text-stone-700">
                  {codEnabled ? <p>Cash on delivery: <span className="font-medium text-[#0A0A0A]">Available</span></p> : null}
                  {mtnNumber ? <p>MTN MoMo: <span className="font-medium text-[#0A0A0A]">{mtnNumber}</span>{mtnName ? ` (${mtnName})` : ""}</p> : <p>MTN Mobile Money accepted.</p>}
                  {airtelNumber ? <p>Airtel Money: <span className="font-medium text-[#0A0A0A]">{airtelNumber}</span>{airtelName ? ` (${airtelName})` : ""}</p> : <p>Airtel Money accepted.</p>}
                  {paymentInstructions ? <p className="pt-1 text-stone-600">{paymentInstructions}</p> : <p className="pt-1 text-stone-600">No online payment is taken on this website. We confirm by call/message.</p>}
                </div>
              </div>

              <button type="submit" disabled={pending} className="inline-flex h-12 min-h-[48px] w-full items-center justify-center rounded-full bg-[#0A0A0A] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#2a2520] disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-600 sm:w-auto sm:min-w-56">
                {pending ? "Placing order..." : "Place order"}
              </button>
              <p className="text-xs text-stone-500">By placing your order, you agree to be contacted on the phone number provided.</p>
            </form>
          </section>

          <aside className="order-first h-fit rounded-2xl border border-[#e7e1d8] bg-white p-6 shadow-[0_1px_2px_rgba(10,10,10,0.04)] lg:order-last lg:sticky lg:top-28">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8a6722]">Summary</p>
            <h2 className="mt-2 font-serif text-2xl text-[#0A0A0A]">Order summary</h2>
            <ul className="mt-5 divide-y divide-[#efe9df]">
              {items.map((item) => (
                <li key={item.variantId} className="flex gap-3 py-3 first:pt-0">
                  <ProductImage imageUrl={item.imageUrl} name={item.productName} className="h-14 w-14 shrink-0 rounded-lg border border-[#ece6db]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#0A0A0A]">{item.productName}</p>
                    <p className="mt-0.5 text-xs text-stone-500">{item.variantLabel} · Qty {item.quantity}</p>
                  </div>
                  <p className="shrink-0 text-sm font-medium text-[#0A0A0A]">{formatUGX(item.price * item.quantity)}</p>
                </li>
              ))}
            </ul>

            <div className="mt-5 border-t border-[#e7e1d8] pt-4">
              <label htmlFor="discountCode" className="block text-sm font-medium text-stone-800">Discount code</label>
              <div className="mt-2 flex gap-2">
                <input
                  id="discountCode"
                  name="discountCode"
                  type="text"
                  value={discountCodeInput}
                  onChange={(e) => {
                    setDiscountCodeInput(e.target.value.toUpperCase());
                    if (discountError) setDiscountError(null);
                  }}
                  disabled={pending || discountPending}
                  placeholder="e.g. SAVE10"
                  autoCapitalize="characters"
                  spellCheck={false}
                  className="h-11 min-w-0 flex-1 rounded-xl border border-[#d8d0c2] bg-white px-3 text-sm text-[#0A0A0A] outline-none transition placeholder:text-stone-400 focus:border-[#C9A24B] focus:ring-2 focus:ring-[#C9A24B]/15 disabled:bg-stone-50"
                />
                <button
                  type="button"
                  onClick={handleApplyDiscount}
                  disabled={pending || discountPending || items.length === 0}
                  className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl border border-[#0A0A0A] px-4 text-sm font-semibold text-[#0A0A0A] transition-colors hover:bg-[#FAF7F2] disabled:cursor-not-allowed disabled:border-stone-300 disabled:text-stone-400"
                >
                  {discountPending ? "Applying..." : "Apply"}
                </button>
              </div>
              {discountError ? (
                <p role="status" className="mt-2 text-xs leading-5 text-red-700">{discountError}</p>
              ) : null}
              {appliedDiscount ? (
                <div className="mt-3 flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-emerald-800">
                      Code <span className="font-mono">{appliedDiscount.code}</span> applied
                    </p>
                    <p className="mt-0.5 text-xs text-emerald-700">You save {formatUGX(appliedDiscount.discountAmount)}.</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveDiscount}
                    disabled={pending || discountPending}
                    className="shrink-0 text-xs font-medium text-emerald-800 underline underline-offset-2 hover:text-emerald-950 disabled:opacity-60"
                  >
                    Remove
                  </button>
                </div>
              ) : null}
            </div>

            <dl className="mt-5 space-y-2 border-t border-[#e7e1d8] pt-4 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-stone-600">Subtotal</dt>
                <dd className="font-medium text-[#0A0A0A]">{formatUGX(totalPrice)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-stone-600">Discount</dt>
                <dd className={appliedDiscount && appliedDiscount.discountAmount > 0 ? "font-medium text-emerald-700" : "text-stone-500"}>
                  {appliedDiscount && appliedDiscount.discountAmount > 0
                    ? `-${formatUGX(appliedDiscount.discountAmount)}`
                    : "�"}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-stone-600">Delivery fee</dt>
                <dd className="font-medium text-[#0A0A0A]">{selectedDeliveryFee > 0 ? formatUGX(selectedDeliveryFee) : "Free"}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-t border-[#efe9df] pt-3">
                <dt className="text-sm font-semibold text-[#0A0A0A]">Total</dt>
                <dd className="text-xl font-semibold tracking-tight text-[#8a6722]">
                  {formatUGX((appliedDiscount ? appliedDiscount.total : totalPrice) + selectedDeliveryFee)}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs leading-5 text-stone-500">Prices and discount are checked against the shop database when the order is placed.</p>
            <Link href="/cart" className="mt-4 inline-flex text-sm font-medium text-[#0A0A0A] underline decoration-[#C9A24B] underline-offset-4 hover:text-[#8a6722]">
              Back to cart
            </Link>          </aside>
        </div>
      )}
    </div>
  );
}

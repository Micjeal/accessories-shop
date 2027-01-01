import type { Metadata } from "next";
import { connection } from "next/server";
import { getStoreSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Returns & Exchanges | Accessories Shop" };
export const instant = false;

export default async function ReturnsPage() {
  await connection();
  const settings = await getStoreSettings();
  const storeName = settings.storeName || "Accessories Shop";
  const contactEmail = settings.contactEmail;
  const contactPhone = settings.contactPhone;

  return (
    <main className="bg-[#FAF7F0]">
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8B7332]">Policy</p>
        <h1 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-medium tracking-tight text-[#0D0C0A] sm:text-5xl">Returns &amp; Exchanges</h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-stone-600">
          We want you to love what you order from {storeName}. If something isn&apos;t right, we&apos;ll help you find a fair solution.
        </p>

        <div className="mt-8 space-y-6">
          {settings.returnsPolicy ? (
            <section className="rounded-2xl border border-[#E8E2D5] bg-white p-6 sm:p-7">
              <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Our returns policy</h2>
              <div className="mt-4 whitespace-pre-line text-sm leading-7 text-stone-700">{settings.returnsPolicy}</div>
            </section>
          ) : (
            <>
              <section className="rounded-2xl border border-[#E8E2D5] bg-white p-6 sm:p-7">
                <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Eligibility</h2>
                <ul className="mt-4 space-y-3 text-sm leading-7 text-stone-700">
                  <li>Items can be considered for return or exchange within <span className="font-medium text-[#0D0C0A]">48 hours</span> of delivery or pickup, unless stated otherwise on the product.</li>
                  <li>Items should be unused, in original condition, and with all packaging/tags where applicable.</li>
                  <li>For hygiene and safety reasons, some personal-use items (such as earrings or beauty accessories) may not be eligible once opened or used.</li>
                </ul>
              </section>

              <section className="rounded-2xl border border-[#E8E2D5] bg-white p-6 sm:p-7">
                <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Damaged or wrong items</h2>
                <p className="mt-4 text-sm leading-7 text-stone-700">
                  If you receive a damaged, defective, or incorrect item, please contact us as soon as possible with your order number and clear photos. We&apos;ll review it and arrange a replacement, exchange, or refund where appropriate.
                </p>
              </section>

              <section className="rounded-2xl border border-[#E8E2D5] bg-white p-6 sm:p-7">
                <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">How to request a return</h2>
                <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-7 text-stone-700">
                  <li>Contact us with your order number and reason for return.</li>
                  <li>Share photos if the item is damaged or incorrect.</li>
                  <li>Wait for confirmation before sending or bringing the item back.</li>
                </ol>
              </section>

              <section className="rounded-2xl border border-[#E8E2D5] bg-white p-6 sm:p-7">
                <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Refunds</h2>
                <p className="mt-4 text-sm leading-7 text-stone-700">
                  Approved refunds are issued using the original payment method where possible, or another agreed method. Delivery fees may be non-refundable unless the issue was caused by us.
                </p>
              </section>
            </>
          )}

          <section className="rounded-2xl border border-[#E8E2D5] bg-[#F6F1E8] p-6 sm:p-7">
            <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Need help?</h2>
            <p className="mt-3 text-sm leading-7 text-stone-700">
              For return requests, contact {storeName}{contactPhone ? ` on ${contactPhone}` : ""}{contactEmail ? ` or ${contactEmail}` : ""}.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

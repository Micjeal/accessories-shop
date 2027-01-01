import type { Metadata } from "next";
import { connection } from "next/server";
import { getStoreSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Terms & Conditions | Accessories Shop" };
export const instant = false;

export default async function TermsPage() {
  await connection();
  const settings = await getStoreSettings();
  const storeName = settings.storeName || "Accessories Shop";
  const contactEmail = settings.contactEmail;
  const contactPhone = settings.contactPhone;

  return (
    <main className="bg-[#FAF7F0]">
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8B7332]">Policy</p>
        <h1 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-medium tracking-tight text-[#0D0C0A] sm:text-5xl">Terms &amp; Conditions</h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-stone-600">
          By using {storeName} and placing an order, you agree to the terms below.
        </p>

        <div className="mt-8 space-y-6">
          {settings.termsPolicy ? (
            <section className="rounded-2xl border border-[#E8E2D5] bg-white p-6 sm:p-7">
              <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Our terms</h2>
              <div className="mt-4 whitespace-pre-line text-sm leading-7 text-stone-700">{settings.termsPolicy}</div>
            </section>
          ) : (
            <>
              <section className="rounded-2xl border border-[#E8E2D5] bg-white p-6 sm:p-7">
                <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Orders</h2>
                <ul className="mt-4 space-y-3 text-sm leading-7 text-stone-700">
                  <li>Orders are confirmed after we receive your order details and, where required, payment confirmation.</li>
                  <li>Product availability, colors, and prices may change, but confirmed orders will be handled based on the details agreed at confirmation.</li>
                  <li>Please ensure your phone number and delivery details are correct so we can reach you.</li>
                </ul>
              </section>

              <section className="rounded-2xl border border-[#E8E2D5] bg-white p-6 sm:p-7">
                <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Pricing &amp; payment</h2>
                <p className="mt-4 text-sm leading-7 text-stone-700">
                  Prices are shown in UGX unless stated otherwise. Available payment methods may include mobile money, cash on delivery, or other options shown at checkout.
                </p>
              </section>

              <section className="rounded-2xl border border-[#E8E2D5] bg-white p-6 sm:p-7">
                <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Delivery</h2>
                <p className="mt-4 text-sm leading-7 text-stone-700">
                  Delivery times depend on your location and item availability. We&apos;ll communicate expected delivery/pickup arrangements after order confirmation.
                </p>
              </section>

              <section className="rounded-2xl border border-[#E8E2D5] bg-white p-6 sm:p-7">
                <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Returns &amp; issues</h2>
                <p className="mt-4 text-sm leading-7 text-stone-700">
                  Returns and exchanges are handled according to our Returns &amp; Exchanges policy. If there is an issue with your order, contact us as soon as possible.
                </p>
              </section>
            </>
          )}

          <section className="rounded-2xl border border-[#E8E2D5] bg-[#F6F1E8] p-6 sm:p-7">
            <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Contact</h2>
            <p className="mt-3 text-sm leading-7 text-stone-700">
              Questions about these terms? Contact {storeName}{contactPhone ? ` on ${contactPhone}` : ""}{contactEmail ? ` or ${contactEmail}` : ""}.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

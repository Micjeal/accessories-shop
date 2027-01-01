import type { Metadata } from "next";
import { connection } from "next/server";
import { getStoreSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Privacy Policy | Accessories Shop" };
export const instant = false;

export default async function PrivacyPage() {
  await connection();
  const settings = await getStoreSettings();
  const storeName = settings.storeName || "Accessories Shop";
  const contactEmail = settings.contactEmail;
  const contactPhone = settings.contactPhone;

  return (
    <main className="bg-[#FAF7F0]">
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8B7332]">Policy</p>
        <h1 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-medium tracking-tight text-[#0D0C0A] sm:text-5xl">Privacy Policy</h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-stone-600">
          {storeName} respects your privacy. This page explains what information we collect, how we use it, and how we keep it safe.
        </p>

        <div className="mt-8 space-y-6">
          {settings.privacyPolicy ? (
            <section className="rounded-2xl border border-[#E8E2D5] bg-white p-6 sm:p-7">
              <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Our privacy policy</h2>
              <div className="mt-4 whitespace-pre-line text-sm leading-7 text-stone-700">{settings.privacyPolicy}</div>
            </section>
          ) : (
            <>
              <section className="rounded-2xl border border-[#E8E2D5] bg-white p-6 sm:p-7">
                <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Information we collect</h2>
                <ul className="mt-4 space-y-3 text-sm leading-7 text-stone-700">
                  <li><span className="font-medium text-[#0D0C0A]">Contact details</span> such as your name, phone number, email address, and delivery address.</li>
                  <li><span className="font-medium text-[#0D0C0A]">Order details</span> such as items purchased, order notes, and delivery preferences.</li>
                  <li><span className="font-medium text-[#0D0C0A]">Account details</span> if you create an account, including login and saved address information.</li>
                </ul>
              </section>

              <section className="rounded-2xl border border-[#E8E2D5] bg-white p-6 sm:p-7">
                <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">How we use your information</h2>
                <ul className="mt-4 space-y-3 text-sm leading-7 text-stone-700">
                  <li>To process orders, confirm payments, and arrange delivery or pickup.</li>
                  <li>To communicate about your order, returns, or support requests.</li>
                  <li>To improve our products, service, and shopping experience.</li>
                </ul>
              </section>

              <section className="rounded-2xl border border-[#E8E2D5] bg-white p-6 sm:p-7">
                <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Sharing</h2>
                <p className="mt-4 text-sm leading-7 text-stone-700">
                  We only share information when needed to run the shop — for example with delivery or payment service providers involved in completing your order. We do not sell your personal information.
                </p>
              </section>

              <section className="rounded-2xl border border-[#E8E2D5] bg-white p-6 sm:p-7">
                <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Your choices</h2>
                <p className="mt-4 text-sm leading-7 text-stone-700">
                  You can ask us to update or correct your details. If you have an account, you can also manage saved addresses and profile information from your account pages.
                </p>
              </section>
            </>
          )}

          <section className="rounded-2xl border border-[#E8E2D5] bg-[#F6F1E8] p-6 sm:p-7">
            <h2 className="font-[family-name:var(--font-cormorant)] text-2xl text-[#0D0C0A]">Contact</h2>
            <p className="mt-3 text-sm leading-7 text-stone-700">
              For privacy questions, contact {storeName}{contactPhone ? ` on ${contactPhone}` : ""}{contactEmail ? ` or ${contactEmail}` : ""}.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

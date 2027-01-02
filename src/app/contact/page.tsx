import type { Metadata } from "next";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = {
  title: "Contact & Support | Accessories Shop",
  description: "Get in touch with Accessories Shop for order help, delivery questions, or product support in Kampala.",
};

export default function ContactPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Contact & Support</p>
          <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#0A0A0A] sm:text-5xl">We’re here to help.</h1>
          <p className="mt-4 max-w-xl text-sm leading-7 text-stone-600 sm:text-base">
            Questions about an order, delivery in Kampala, or a product? Send us a message and we’ll get back to you.
          </p>

          <div className="mt-8 space-y-4 rounded-2xl border border-[#e7e1d8] bg-[#FAF7F2] p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Support hours</p>
              <p className="mt-1 text-sm text-stone-700">Mon – Sat, 9:00 AM – 6:00 PM (EAT)</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Common help</p>
              <ul className="mt-2 space-y-2 text-sm text-stone-700">
                <li>• Order status and delivery updates</li>
                <li>• Returns and exchanges</li>
                <li>• Product sizing and availability</li>
                <li>• Payment confirmation (MTN/Airtel MoMo)</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#e7e1d8] bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-[#0A0A0A]">Send a message</h2>
          <p className="mt-1 text-sm text-stone-600">Fill in the form and our team will respond as soon as possible.</p>
          <div className="mt-5">
            <ContactForm />
          </div>
        </div>
      </div>
    </main>
  );
}

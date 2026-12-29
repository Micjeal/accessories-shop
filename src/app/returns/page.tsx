import type { Metadata } from "next";
import { connection } from "next/server";
import { getStoreSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Returns Policy | Accessories Shop" };
export const instant = false;
export default async function ReturnsPage() {
  await connection();
  const settings = await getStoreSettings();
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Policy</p>
      <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#0A0A0A]">Returns Policy</h1>
      <div className="mt-6 whitespace-pre-line rounded-2xl border border-[#e7e1d8] bg-white p-6 text-sm leading-7 text-stone-700">
        {settings.returnsPolicy || "Returns policy information will be available here soon. Please contact the shop for assistance."}
      </div>
    </main>
  );
}

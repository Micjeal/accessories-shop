"use client";
export function PrintButton() {
  return <button type="button" onClick={() => window.print()} className="inline-flex h-10 items-center rounded-lg bg-[#0A0A0A] px-4 text-sm font-medium text-white">Print / Save PDF</button>;
}

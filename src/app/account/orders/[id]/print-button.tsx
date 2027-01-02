"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-10 items-center rounded-full bg-[#0D0C0A] px-5 text-sm font-medium text-white transition hover:bg-[#2a2520]"
    >
      Print / Save PDF
    </button>
  );
}

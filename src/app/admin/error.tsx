"use client";
export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
      <h2 className="text-lg font-semibold text-red-900">Admin page error</h2>
      <p className="mt-2 text-sm text-red-800">Something went wrong loading this admin view.</p>
      <button type="button" onClick={reset} className="mt-4 inline-flex h-10 items-center rounded-full bg-[#0A0A0A] px-5 text-sm font-semibold text-white">Retry</button>
    </div>
  );
}

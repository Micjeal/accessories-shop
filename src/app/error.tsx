"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Something went wrong</p>
      <h1 className="mt-4 font-serif text-4xl tracking-tight text-[#0A0A0A]">We could not load this page</h1>
      <p className="mt-4 max-w-md text-sm leading-7 text-stone-600">Please try again. If the problem continues, refresh the page.</p>
      <button type="button" onClick={reset} className="mt-8 inline-flex h-11 items-center rounded-full bg-[#0A0A0A] px-6 text-sm font-medium text-white">Try again</button>
    </main>
  );
}

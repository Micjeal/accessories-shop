import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6722]">Page not found</p>
      <h1 className="mt-4 font-serif text-5xl tracking-tight text-[#0A0A0A]">404</h1>
      <p className="mt-4 max-w-md text-sm leading-7 text-stone-600">The page you are looking for does not exist or may have been moved.</p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className="inline-flex h-11 items-center rounded-full bg-[#0A0A0A] px-6 text-sm font-medium text-white">Go home</Link>
        <Link href="/search" className="inline-flex h-11 items-center rounded-full border border-[#d8d0c2] px-6 text-sm font-medium text-[#0A0A0A]">Shop products</Link>
      </div>
    </main>
  );
}

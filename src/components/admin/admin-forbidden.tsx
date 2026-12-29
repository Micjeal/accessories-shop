import Link from "next/link";

export function AdminForbidden({
  title = "Access denied",
  message = "You don't have permission to view this admin page.",
}: {
  title?: string;
  message?: string;
}) {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
      <div className="w-full max-w-md rounded-[2rem] border border-[#e7e1d8] bg-white p-8 text-center shadow-[0_12px_40px_rgba(10,10,10,0.05)]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-red-600">Error 403</p>
        <h1 className="mt-3 font-serif text-3xl tracking-tight text-[#0A0A0A]">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-stone-600">{message}</p>
        <Link
          href="/"
          className="mt-7 inline-flex h-11 items-center justify-center rounded-full bg-[#0A0A0A] px-6 text-sm font-medium text-white transition-colors hover:bg-[#2a2520]"
        >
          Back to shop
        </Link>
      </div>
    </div>
  );
}
export default function Loading() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="h-4 w-24 animate-pulse rounded bg-[#e7e1d8]" />
      <div className="mt-4 h-10 w-72 max-w-full animate-pulse rounded bg-[#e7e1d8]" />
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl border border-[#e7e1d8] bg-white">
            <div className="aspect-[4/5] animate-pulse bg-[#efe9df]" />
            <div className="space-y-3 p-4">
              <div className="h-4 w-2/3 animate-pulse rounded bg-[#e7e1d8]" />
              <div className="h-4 w-1/3 animate-pulse rounded bg-[#efe9df]" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}

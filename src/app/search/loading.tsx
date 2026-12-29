export default function SearchLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="h-3 w-16 animate-pulse rounded bg-stone-200" />
      <div className="mt-3 h-8 w-64 max-w-full animate-pulse rounded bg-stone-200" />
      <div className="mt-4 h-12 w-full max-w-xl animate-pulse rounded-xl bg-stone-200" />
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-2xl border border-stone-200 bg-white"
          >
            <div className="aspect-square w-full animate-pulse bg-stone-200" />
            <div className="space-y-2 p-4">
              <div className="h-3 w-16 animate-pulse rounded bg-stone-200" />
              <div className="h-4 w-full animate-pulse rounded bg-stone-200" />
              <div className="h-4 w-24 animate-pulse rounded bg-stone-200" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

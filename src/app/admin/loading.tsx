export default function AdminLoading() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-56 animate-pulse rounded bg-[#e7e1d8]" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl border border-[#e7e1d8] bg-white" />)}
      </div>
      <div className="h-72 animate-pulse rounded-2xl border border-[#e7e1d8] bg-white" />
    </div>
  );
}

import { LoadingRegion, Skeleton } from "@/components/ui/states";

export default function Loading() {
  return (
    <LoadingRegion label="Loading events">
      <Skeleton className="mb-2 h-8 w-56" />
      <Skeleton className="mb-6 h-4 w-72" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="rounded-2xl border border-line bg-surface/80 shadow-xl shadow-black/20 p-5">
            <Skeleton className="mb-4 h-5 w-24 rounded-full" />
            <Skeleton className="mb-3 h-5 w-3/4" />
            <Skeleton className="mb-2 h-4 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

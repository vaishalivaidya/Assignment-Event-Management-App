import { LoadingRegion, Skeleton } from "@/components/ui/states";

export default function Loading() {
  return (
    <LoadingRegion label="Loading">
      <Skeleton className="mb-2 h-8 w-48" />
      <Skeleton className="mb-6 h-4 w-80" />
      <div className="space-y-2 rounded-2xl border border-line bg-surface/80 shadow-xl shadow-black/20 p-4">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-12" />
        ))}
      </div>
    </LoadingRegion>
  );
}

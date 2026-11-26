import { LoadingRegion, Skeleton } from "@/components/ui/states";

export default function Loading() {
  return (
    <LoadingRegion label="Loading event">
      <Skeleton className="mb-6 h-4 w-24" />
      <Skeleton className="mb-3 h-5 w-28 rounded-full" />
      <Skeleton className="mb-2 h-9 w-2/3" />
      <Skeleton className="mb-6 h-4 w-48" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-48 lg:col-span-2" />
        <Skeleton className="h-48" />
      </div>
    </LoadingRegion>
  );
}

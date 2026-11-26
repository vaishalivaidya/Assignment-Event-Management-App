import { LoadingRegion, Skeleton } from "@/components/ui/states";

export default function Loading() {
  return (
    <LoadingRegion label="Loading your registrations">
      <Skeleton className="mb-2 h-8 w-56" />
      <Skeleton className="mb-8 h-4 w-80" />
      <Skeleton className="mb-3 h-6 w-32" />
      <div className="space-y-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
    </LoadingRegion>
  );
}

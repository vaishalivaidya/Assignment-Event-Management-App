import { LoadingRegion, Skeleton } from "./states";

/** Loading layout for the organizer's form and list pages. */
export function FormPageSkeleton({ label }: { label: string }) {
  return (
    <LoadingRegion label={label}>
      <div className="mx-auto max-w-2xl space-y-6">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-2/3" />
        <div className="space-y-4 rounded-2xl border border-line bg-surface/80 shadow-xl shadow-black/20 p-6">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}

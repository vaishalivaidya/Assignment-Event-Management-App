import { LoadingRegion, Skeleton } from "@/components/ui/states";

/** Placeholder for the login and sign-up pages while they load. */
export function AuthFormSkeleton({ label }: { label: string }) {
  return (
    <LoadingRegion label={label}>
      <div className="mx-auto max-w-sm">
        <Skeleton className="mb-2 h-8 w-40" />
        <Skeleton className="mb-6 h-4 w-64" />
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      </div>
    </LoadingRegion>
  );
}

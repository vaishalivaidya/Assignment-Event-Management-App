"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import { pluralize } from "@/lib/format";

type Props = {
  eventId: string;
  eventTitle: string;
  status: "DRAFT" | "PUBLISHED" | "CANCELED";
  activeRegistrations: number;
  hasImages: boolean;
};

/** Permanently delete an event, after an explicit confirmation. */
export function DeleteEventButton({ eventId, eventTitle, status, activeRegistrations, hasImages }: Props) {
  const router = useRouter();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The server enforces this too; here it just explains instead of offering a doomed button.
  if (status === "PUBLISHED" && activeRegistrations > 0) {
    return (
      <p className="text-sm text-ink-muted">
        {pluralize(activeRegistrations, "person is", "people are")} registered, so this event can&apos;t be deleted. Cancel
        it first, then you can delete it.
      </p>
    );
  }

  async function remove() {
    setIsPending(true);
    setError(null);
    const result = await apiRequest("DELETE", `/api/events/${eventId}`);
    if (!result.ok) {
      setIsPending(false);
      setError(result.error.message);
      return;
    }
    router.push("/organizer");
    router.refresh();
  }

  const alsoRemoved = [
    hasImages ? "its images" : null,
    activeRegistrations > 0 ? pluralize(activeRegistrations, "registration") : null,
  ].filter(Boolean);

  return (
    <div className="space-y-3">
      {error && <Alert tone="error">{error}</Alert>}
      {isConfirming ? (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4">
          <p className="text-sm font-semibold text-rose-200">Delete &ldquo;{eventTitle}&rdquo; permanently?</p>
          <p className="mt-1 text-sm text-rose-200">
            {alsoRemoved.length > 0 ? `This also removes ${alsoRemoved.join(" and ")}. ` : ""}
            This can&apos;t be undone.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="danger" onClick={remove} isLoading={isPending}>
              Yes, delete event
            </Button>
            <Button variant="secondary" onClick={() => setIsConfirming(false)} disabled={isPending}>
              Keep event
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="danger" onClick={() => setIsConfirming(true)}>
          Delete event
        </Button>
      )}
    </div>
  );
}

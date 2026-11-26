"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import { pluralize } from "@/lib/format";

type Status = "DRAFT" | "PUBLISHED" | "CANCELED";

type Props = { eventId: string; status: Status; activeRegistrations: number; hasStarted: boolean };

/** Publish, unpublish and cancel. Canceling asks for confirmation because it can't be undone. */
export function EventStatusActions({ eventId, status, activeRegistrations, hasStarted }: Props) {
  const router = useRouter();
  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false);
  const [pending, setPending] = useState<Status | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function changeStatus(next: Status, successText: string) {
    setPending(next);
    setMessage(null);
    const result = await apiRequest("PATCH", `/api/events/${eventId}`, { status: next });
    setPending(null);
    setIsConfirmingCancel(false);
    setMessage(result.ok ? { tone: "success", text: successText } : { tone: "error", text: result.error.message });
    router.refresh();
  }

  if (status === "CANCELED") {
    return <Alert tone="info">This event is canceled. Canceled events can&apos;t be edited or reopened.</Alert>;
  }

  return (
    <div>
      <div aria-live="polite" className={message ? "mb-3" : undefined}>
        {message && <Alert tone={message.tone}>{message.text}</Alert>}
      </div>

      {isConfirmingCancel ? (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4">
          <p className="text-sm font-semibold text-rose-200">Cancel this event?</p>
          <p className="mt-1 text-sm text-rose-200">
            {activeRegistrations > 0
              ? `${pluralize(activeRegistrations, "registered attendee")} will see it as canceled. `
              : ""}
            This can&apos;t be undone.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="danger" onClick={() => changeStatus("CANCELED", "The event is canceled.")} isLoading={pending === "CANCELED"}>
              Yes, cancel event
            </Button>
            <Button variant="secondary" onClick={() => setIsConfirmingCancel(false)} disabled={pending !== null}>
              Keep event
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {status === "DRAFT" && !hasStarted && (
            <Button onClick={() => changeStatus("PUBLISHED", "Published. Attendees can now register.")} isLoading={pending === "PUBLISHED"}>
              Publish
            </Button>
          )}
          {status === "PUBLISHED" && activeRegistrations === 0 && (
            <Button
              variant="secondary"
              onClick={() => changeStatus("DRAFT", "Moved back to draft. It's no longer listed publicly.")}
              isLoading={pending === "DRAFT"}
            >
              Move back to draft
            </Button>
          )}
          <Button variant="danger" onClick={() => setIsConfirmingCancel(true)} disabled={pending !== null}>
            Cancel event
          </Button>
        </div>
      )}
    </div>
  );
}

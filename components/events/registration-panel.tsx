"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button, LinkButton } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import type { Availability } from "@/lib/services/event-dto";

type Props = {
  eventId: string;
  eventTitle: string;
  availability: Availability;
  viewerRole: "ORGANIZER" | "ATTENDEE" | null;
  isOwner: boolean;
  registrationId: string | null;
};

type Message = { tone: "success" | "error"; text: string };

const CLOSED_REASON: Partial<Record<Availability, string>> = {
  FULL: "This event is full. Places open up if someone cancels.",
  STARTED: "Registration is closed because this event has started.",
  CANCELED: "This event has been canceled by the organizer.",
  DRAFT: "This event is a draft and is not open for registration yet.",
};

/**
 * Register / cancel controls. The server re-checks everything; after each
 * action the page is refreshed so places-left always matches the database.
 */
export function RegistrationPanel({ eventId, eventTitle, availability, viewerRole, isOwner, registrationId }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState<Message | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false);

  async function register() {
    setIsPending(true);
    setMessage(null);
    const result = await apiRequest("POST", `/api/events/${eventId}/registrations`);
    setMessage(
      result.ok
        ? { tone: "success", text: `You're registered for ${eventTitle}. See you there!` }
        : { tone: "error", text: result.error.message },
    );
    setIsPending(false);
    router.refresh();
  }

  async function cancel() {
    if (!registrationId) return;
    setIsPending(true);
    setMessage(null);
    const result = await apiRequest("DELETE", `/api/registrations/${registrationId}`);
    setMessage(
      result.ok
        ? { tone: "success", text: "Your registration is canceled and your place has been released." }
        : { tone: "error", text: result.error.message },
    );
    setIsConfirmingCancel(false);
    setIsPending(false);
    router.refresh();
  }

  return (
    <div>
      {/* The live region stays mounted so screen readers announce new messages; it only takes space when filled. */}
      <div aria-live="polite" className={message ? "mb-4" : undefined}>
        {message && <Alert tone={message.tone}>{message.text}</Alert>}
      </div>
      {renderAction()}
    </div>
  );

  function renderAction() {
    if (isOwner) {
      return (
        <div className="flex flex-wrap gap-2">
          <LinkButton href={`/organizer/events/${eventId}/edit`}>Edit event</LinkButton>
          <LinkButton href={`/organizer/events/${eventId}/attendees`} variant="secondary">
            View attendees
          </LinkButton>
        </div>
      );
    }

    if (viewerRole === "ORGANIZER") {
      return <p className="text-sm text-ink-muted">Organizer accounts can&apos;t register. Log in as an attendee to register.</p>;
    }

    if (registrationId) {
      if (isConfirmingCancel) {
        return (
          <div className="rounded-lg border border-line bg-surface-2 p-4">
            <p className="text-sm font-medium text-ink">Cancel your registration?</p>
            <p className="mt-1 text-sm text-ink-muted">Your place will be released to someone else.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="danger" onClick={cancel} isLoading={isPending}>
                Yes, cancel registration
              </Button>
              <Button variant="secondary" onClick={() => setIsConfirmingCancel(false)} disabled={isPending}>
                Keep my place
              </Button>
            </div>
          </div>
        );
      }
      return (
        <div className="space-y-3">
          <p className="text-sm font-medium text-emerald-300">You&apos;re registered for this event.</p>
          {availability !== "STARTED" && (
            <Button variant="danger" onClick={() => setIsConfirmingCancel(true)}>
              Cancel registration
            </Button>
          )}
        </div>
      );
    }

    const closedReason = CLOSED_REASON[availability];
    if (closedReason) return <p className="text-sm text-ink-muted">{closedReason}</p>;

    if (!viewerRole) {
      return (
        <div className="space-y-2">
          <LinkButton href={`/login?next=${encodeURIComponent(`/events/${eventId}`)}`}>Log in to register</LinkButton>
          <p className="text-sm text-ink-muted">
            No account?{" "}
            <Link href={`/signup?next=${encodeURIComponent(`/events/${eventId}`)}`} className="font-medium text-brand-soft hover:underline">
              Sign up as an attendee
            </Link>
          </p>
        </div>
      );
    }

    return (
      <Button onClick={register} isLoading={isPending}>
        Register for this event
      </Button>
    );
  }
}

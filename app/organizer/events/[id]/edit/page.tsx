import type { Metadata } from "next";
import Link from "next/link";
import { EventForm } from "@/components/events/event-form";
import { DeleteEventButton } from "@/components/events/delete-event-button";
import { EventStatusActions } from "@/components/events/event-status-actions";
import { ImageManager } from "@/components/events/image-manager";
import { Alert } from "@/components/ui/alert";
import { StatusBadge } from "@/components/events/status-badge";
import { PageHeader } from "@/components/ui/states";
import { utcToZonedLocal } from "@/lib/datetime";
import { formatEventSchedule } from "@/lib/format";
import { orNotFound, requirePageRole } from "@/lib/page-helpers";
import { getOrganizerEvent } from "@/lib/services/events";
import { listTimeZones } from "@/lib/time-zones";
import { parseId } from "@/lib/validation";

export const metadata: Metadata = { title: "Edit event" };

export default async function EditEventPage({ params, searchParams }: PageProps<"/organizer/events/[id]/edit">) {
  const { id } = await params;
  const isJustCreated = (await searchParams).created === "1";
  const actor = await requirePageRole("ORGANIZER", `/organizer/events/${id}/edit`);
  // Scoped to the signed-in organizer: someone else's event is a 404.
  const event = await orNotFound(Promise.resolve().then(() => getOrganizerEvent(actor, parseId(id, "Event"))));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/organizer" className="text-sm font-medium text-brand-soft hover:underline">
          ← Dashboard
        </Link>
      </div>
      <PageHeader
        title={event.title}
        description={formatEventSchedule(event.startsAt, event.endsAt, event.timezone)}
        action={<StatusBadge status={event.status} />}
      />

      {isJustCreated && (
        <Alert tone="success" title="Event created">
          Add a cover image and some photos below to make it stand out.
        </Alert>
      )}

      <section aria-labelledby="status-heading" className="rounded-2xl border border-line bg-surface/80 shadow-xl shadow-black/20 p-6">
        <h2 id="status-heading" className="mb-1 text-base font-semibold">
          Status
        </h2>
        <p className="mb-4 text-sm text-ink-muted">
          {event.activeRegistrations} of {event.capacity} places taken.{" "}
          <Link href={`/organizer/events/${event.id}/attendees`} className="font-medium text-brand-soft hover:underline">
            View attendees
          </Link>
        </p>
        <EventStatusActions
          eventId={event.id}
          status={event.status}
          activeRegistrations={event.activeRegistrations}
          hasStarted={event.availability === "STARTED"}
        />
      </section>

      {event.status !== "CANCELED" && (
        <section aria-labelledby="images-heading" className="rounded-2xl border border-line bg-surface/80 shadow-xl shadow-black/20 p-6">
          <h2 id="images-heading" className="mb-4 text-base font-semibold">
            Images
          </h2>
          <ImageManager
            eventId={event.id}
            eventTitle={event.title}
            coverImageId={event.coverImageId}
            galleryImageIds={event.galleryImageIds}
          />
        </section>
      )}

      {event.status !== "CANCELED" && (
        <section aria-labelledby="details-heading" className="rounded-2xl border border-line bg-surface/80 shadow-xl shadow-black/20 p-6">
          <h2 id="details-heading" className="mb-4 text-base font-semibold">
            Details
          </h2>
          <EventForm
            mode="edit"
            eventId={event.id}
            activeRegistrations={event.activeRegistrations}
            timeZones={listTimeZones(event.timezone)}
            initial={{
              title: event.title,
              description: event.description,
              venue: event.venue,
              startsLocal: utcToZonedLocal(new Date(event.startsAt), event.timezone),
              endsLocal: event.endsAt ? utcToZonedLocal(new Date(event.endsAt), event.timezone) : "",
              timezone: event.timezone,
              capacity: String(event.capacity),
            }}
          />
        </section>
      )}

      <section aria-labelledby="delete-heading" className="rounded-2xl border border-rose-500/20 bg-surface/80 p-6 shadow-xl shadow-black/20">
        <h2 id="delete-heading" className="mb-1 text-base font-semibold">
          Delete event
        </h2>
        <p className="mb-4 text-sm text-ink-muted">Removes the event for good. Use Cancel instead if attendees should see that it&apos;s off.</p>
        <DeleteEventButton
          eventId={event.id}
          eventTitle={event.title}
          status={event.status}
          activeRegistrations={event.activeRegistrations}
          hasImages={event.coverImageId !== null || event.galleryImageIds.length > 0}
        />
      </section>
    </div>
  );
}

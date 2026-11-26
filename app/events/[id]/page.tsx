import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { cache } from "react";
import { AvailabilityBadge } from "@/components/events/availability-badge";
import { RegistrationPanel } from "@/components/events/registration-panel";
import { Badge } from "@/components/ui/badge";
import { getCurrentActor, type Actor } from "@/lib/auth/guards";
import { formatEventSchedule, formatTimeZone } from "@/lib/format";
import { orNotFound } from "@/lib/page-helpers";
import { getEventForViewer } from "@/lib/services/events";
import { parseId } from "@/lib/validation";

async function fetchView(viewer: Actor | null, rawId: string) {
  return getEventForViewer(viewer, parseId(rawId, "Event")); // a bad id is NOT_FOUND
}

// cache(): generateMetadata and the page share one database round trip per request.
const loadEvent = cache(async (rawId: string) => {
  await connection(); // places left and "has it started" depend on the current time
  const viewer = await getCurrentActor();
  const view = await orNotFound(fetchView(viewer, rawId));
  return { viewer, ...view };
});

export async function generateMetadata({ params }: PageProps<"/events/[id]">): Promise<Metadata> {
  const { event } = await loadEvent((await params).id);
  return { title: event.title };
}

export default async function EventPage({ params }: PageProps<"/events/[id]">) {
  const { viewer, event, isOwner, myRegistration } = await loadEvent((await params).id);

  return (
    <article>
      <Link href="/" className="text-sm font-medium text-brand-soft hover:underline">
        ← All events
      </Link>

      <header className="mt-4 mb-6">
        <div className="mb-3 flex flex-wrap gap-2">
          <AvailabilityBadge availability={event.availability} placesLeft={event.placesLeft} />
          {isOwner && <Badge tone="indigo">Your event</Badge>}
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{event.title}</h1>
        <p className="mt-2 text-sm text-ink-muted">Organized by {event.organizerName}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="about" className="rounded-2xl border border-line bg-surface/80 shadow-xl shadow-black/20 p-6 lg:col-span-2">
          <h2 id="about" className="text-base font-semibold text-ink">
            About this event
          </h2>
          <p className="mt-3 text-sm leading-6 whitespace-pre-line text-ink-soft">{event.description}</p>
        </section>

        {/* On phones the key facts and the Register button come before the description. */}
        <aside className="order-first space-y-6 lg:order-none">
          <dl className="space-y-4 rounded-2xl border border-line bg-surface/80 shadow-xl shadow-black/20 p-6 text-sm">
            <div>
              <dt className="font-medium text-ink-subtle">When</dt>
              <dd className="mt-1 text-ink">{formatEventSchedule(event.startsAt, event.endsAt, event.timezone)}</dd>
              <dd className="text-xs text-ink-subtle">Time zone: {formatTimeZone(event.timezone)}</dd>
            </div>
            <div>
              <dt className="font-medium text-ink-subtle">Where</dt>
              <dd className="mt-1 text-ink">{event.venue}</dd>
            </div>
            <div>
              <dt className="font-medium text-ink-subtle">Places</dt>
              <dd className="mt-1 text-ink">
                {event.placesLeft} of {event.capacity} left
              </dd>
              <dd className="text-xs text-ink-subtle">{event.activeRegistrations} registered</dd>
            </div>
          </dl>

          <div className="rounded-2xl border border-line bg-surface/80 shadow-xl shadow-black/20 p-6">
            <RegistrationPanel
              eventId={event.id}
              eventTitle={event.title}
              availability={event.availability}
              viewerRole={viewer?.role ?? null}
              isOwner={isOwner}
              registrationId={myRegistration?.id ?? null}
            />
          </div>
        </aside>
      </div>
    </article>
  );
}

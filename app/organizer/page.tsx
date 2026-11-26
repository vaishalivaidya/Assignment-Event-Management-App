import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/events/status-badge";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { formatEventSchedule } from "@/lib/format";
import { requirePageRole } from "@/lib/page-helpers";
import { listOrganizerEvents } from "@/lib/services/events";

export const metadata: Metadata = { title: "Organizer dashboard" };

export default async function OrganizerDashboardPage() {
  const actor = await requirePageRole("ORGANIZER", "/organizer");
  const events = await listOrganizerEvents(actor);

  return (
    <>
      <PageHeader
        title="Your events"
        description="Status, capacity and registrations for every event you organize."
        action={<LinkButton href="/organizer/events/new">Create event</LinkButton>}
      />

      {events.length === 0 ? (
        <EmptyState title="You haven't created any events yet" action={<LinkButton href="/organizer/events/new">Create your first event</LinkButton>}>
          Create an event as a draft, then publish it when it&apos;s ready for attendees.
        </EmptyState>
      ) : (
        <>
        {/* Phones: one card per event, so the numbers and actions stay visible. */}
        <ul className="space-y-3 md:hidden">
          {events.map((event) => (
            <li key={event.id} className="rounded-2xl border border-line bg-surface/80 shadow-xl shadow-black/20 p-4">
              <div className="flex flex-wrap gap-1">
                <StatusBadge status={event.status} />
                {event.status === "PUBLISHED" && event.availability === "STARTED" && <Badge>Started</Badge>}
                {event.status === "PUBLISHED" && event.availability === "FULL" && <Badge tone="amber">Full</Badge>}
              </div>
              <Link href={`/events/${event.id}`} className="mt-2 block font-medium text-ink hover:underline">
                {event.title}
              </Link>
              <p className="mt-1 text-xs text-ink-subtle">{formatEventSchedule(event.startsAt, event.endsAt, event.timezone)}</p>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
                {[
                  ["Capacity", event.capacity],
                  ["Registered", event.activeRegistrations],
                  ["Left", event.placesLeft],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg bg-surface-2 py-2">
                    <dt className="text-xs text-ink-subtle">{label}</dt>
                    <dd className="font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3 flex gap-2">
                <LinkButton href={`/organizer/events/${event.id}/attendees`} variant="secondary" size="sm" className="flex-1">
                  Attendees
                </LinkButton>
                <LinkButton href={`/organizer/events/${event.id}/edit`} variant="secondary" size="sm" className="flex-1">
                  {event.status === "CANCELED" ? "View" : "Edit"}
                </LinkButton>
              </div>
            </li>
          ))}
        </ul>

        <div className="hidden overflow-x-auto rounded-2xl border border-line bg-surface/80 shadow-xl shadow-black/20 md:block">
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">Your events with capacity and registrations</caption>
            <thead className="border-b border-line bg-surface-2 text-xs font-medium tracking-wide text-ink-subtle uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">Event</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3 text-right">Capacity</th>
                <th scope="col" className="px-4 py-3 text-right">Registered</th>
                <th scope="col" className="px-4 py-3 text-right">Places left</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {events.map((event) => (
                <tr key={event.id} className="align-top">
                  <td className="px-4 py-4">
                    <Link href={`/events/${event.id}`} className="font-medium text-ink hover:underline">
                      {event.title}
                    </Link>
                    <p className="mt-1 text-xs text-ink-subtle">{formatEventSchedule(event.startsAt, event.endsAt, event.timezone)}</p>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex flex-wrap gap-1">
                      <StatusBadge status={event.status} />
                      {event.status === "PUBLISHED" && event.availability === "STARTED" && <Badge>Started</Badge>}
                      {event.status === "PUBLISHED" && event.availability === "FULL" && <Badge tone="amber">Full</Badge>}
                    </div>
                  </td>
                  <td className="px-4 py-4 text-right tabular-nums">{event.capacity}</td>
                  <td className="px-4 py-4 text-right tabular-nums">{event.activeRegistrations}</td>
                  <td className="px-4 py-4 text-right tabular-nums">{event.placesLeft}</td>
                  <td className="px-4 py-4">
                    <div className="flex justify-end gap-2">
                      <LinkButton href={`/organizer/events/${event.id}/attendees`} variant="secondary" size="sm">
                        Attendees
                      </LinkButton>
                      <LinkButton href={`/organizer/events/${event.id}/edit`} variant="secondary" size="sm">
                        {event.status === "CANCELED" ? "View" : "Edit"}
                      </LinkButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/events/status-badge";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { formatDateTime, formatEventSchedule, formatTimeZone } from "@/lib/format";
import { orNotFound, requirePageRole } from "@/lib/page-helpers";
import { listAttendees } from "@/lib/services/events";
import { parseId } from "@/lib/validation";

export const metadata: Metadata = { title: "Attendees" };

export default async function AttendeesPage({ params }: PageProps<"/organizer/events/[id]/attendees">) {
  const { id } = await params;
  const actor = await requirePageRole("ORGANIZER", `/organizer/events/${id}/attendees`);
  // Another organizer's event is a 404, exactly like a missing one.
  const { event, attendees } = await orNotFound(Promise.resolve().then(() => listAttendees(actor, parseId(id, "Event"))));

  return (
    <div className="space-y-6">
      <Link href="/organizer" className="text-sm font-medium text-brand-soft hover:underline">
        ← Dashboard
      </Link>
      <PageHeader
        title={`Attendees: ${event.title}`}
        description={formatEventSchedule(event.startsAt, event.endsAt, event.timezone)}
        action={<StatusBadge status={event.status} />}
      />

      <dl className="grid grid-cols-3 gap-3 text-center sm:max-w-md">
        {[
          ["Capacity", event.capacity],
          ["Registered", event.activeRegistrations],
          ["Places left", event.placesLeft],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-surface/80 shadow-xl shadow-black/20 p-3">
            <dt className="text-xs text-ink-subtle">{label}</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {attendees.length === 0 ? (
        <EmptyState title="No one has registered yet">
          {event.status === "PUBLISHED"
            ? "Attendees appear here as soon as they register."
            : "Publish the event so attendees can find it and register."}
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface/80 shadow-xl shadow-black/20">
          <table className="w-full min-w-[560px] text-left text-sm">
            <caption className="sr-only">Registered attendees</caption>
            <thead className="border-b border-line bg-surface-2 text-xs font-medium tracking-wide text-ink-subtle uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">Name</th>
                <th scope="col" className="px-4 py-3">Email</th>
                <th scope="col" className="px-4 py-3">Registered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {attendees.map((attendee) => (
                <tr key={attendee.registrationId}>
                  <td className="px-4 py-3 font-medium text-ink">{attendee.name}</td>
                  <td className="px-4 py-3">
                    <a href={`mailto:${attendee.email}`} className="text-brand-soft hover:underline">
                      {attendee.email}
                    </a>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{formatDateTime(attendee.registeredAt, event.timezone)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-line px-4 py-2 text-xs text-ink-subtle">
            Times in the event&apos;s time zone ({formatTimeZone(event.timezone)}).
          </p>
        </div>
      )}
    </div>
  );
}

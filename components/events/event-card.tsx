import Link from "next/link";
import type { EventDto } from "@/lib/services/event-dto";
import { formatEventSchedule } from "@/lib/format";
import { AvailabilityBadge } from "./availability-badge";

export function EventCard({ event }: { event: EventDto }) {
  return (
    <li className="group relative flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md">
      <div className="mb-3">
        <AvailabilityBadge availability={event.availability} placesLeft={event.placesLeft} />
      </div>
      <h2 className="text-base font-semibold text-slate-900">
        {/* The link covers the whole card; the heading stays the accessible name. */}
        <Link href={`/events/${event.id}`} className="after:absolute after:inset-0 focus-visible:outline-none group-focus-within:underline">
          {event.title}
        </Link>
      </h2>
      <p className="mt-2 text-sm text-slate-700">{formatEventSchedule(event.startsAt, event.endsAt, event.timezone)}</p>
      <p className="mt-1 text-sm text-slate-500">{event.venue}</p>
      <p className="mt-4 text-xs text-slate-500">By {event.organizerName}</p>
    </li>
  );
}

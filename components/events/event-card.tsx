import Image from "next/image";
import Link from "next/link";
import { imageUrl } from "@/lib/images";
import type { EventDto } from "@/lib/services/event-dto";
import { formatDateTile, formatEventSchedule } from "@/lib/format";
import { AvailabilityBadge } from "./availability-badge";
import { CapacityBar } from "./capacity-bar";

export function EventCard({ event }: { event: EventDto }) {
  const tile = formatDateTile(event.startsAt, event.timezone);
  return (
    <li className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface/80 p-5 shadow-xl shadow-black/20 transition duration-300 hover:-translate-y-1 hover:border-brand/40 hover:shadow-brand/10">
      {/* Glow that fades in on hover. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 size-48 rounded-full bg-brand/20 opacity-0 blur-3xl transition-opacity duration-300 group-hover:opacity-100"
      />
      {/* Cover image, or a soft gradient so every card in the grid has the same shape. */}
      <div className="relative -mx-5 -mt-5 mb-4 aspect-[2/1] overflow-hidden border-b border-line bg-linear-to-br from-brand-2/30 via-surface-2 to-brand/20">
        {event.coverImageId ? (
          <Image
            src={imageUrl(event.coverImageId)}
            alt=""
            fill
            unoptimized
            sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <span aria-hidden="true" className="grid h-full place-items-center text-5xl font-bold text-white/10">
            {event.title.charAt(0)}
          </span>
        )}
      </div>
      <div className="flex items-start gap-4">
        <div
          aria-hidden="true"
          className="flex w-14 shrink-0 flex-col items-center rounded-xl border border-line bg-linear-to-b from-brand-2/25 to-brand/10 py-2"
        >
          <span className="text-[11px] font-semibold tracking-wider text-brand-soft uppercase">{tile.month}</span>
          <span className="text-2xl leading-none font-bold text-ink">{tile.day}</span>
        </div>
        <div className="min-w-0">
          <AvailabilityBadge availability={event.availability} placesLeft={event.placesLeft} />
          <h2 className="mt-2 text-base leading-snug font-semibold text-ink">
            {/* The link covers the whole card; the heading stays the accessible name. */}
            <Link
              href={`/events/${event.id}`}
              className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none group-focus-within:text-brand-soft"
            >
              {event.title}
            </Link>
          </h2>
        </div>
      </div>
      <p className="mt-4 text-sm text-ink-soft">{formatEventSchedule(event.startsAt, event.endsAt, event.timezone)}</p>
      <p className="mt-1 truncate text-sm text-ink-subtle">{event.venue}</p>
      <div className="mt-auto pt-5">
        <CapacityBar taken={event.activeRegistrations} capacity={event.capacity} />
        <p className="mt-3 text-xs text-ink-subtle">By {event.organizerName}</p>
      </div>
    </li>
  );
}

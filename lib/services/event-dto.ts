import type { EventStatus } from "@/lib/generated/prisma/enums";

/** Why an event can or cannot take registrations right now. */
export type Availability = "OPEN" | "FULL" | "STARTED" | "CANCELED" | "DRAFT";

export type EventRow = {
  id: string;
  title: string;
  description: string;
  startsAt: Date;
  endsAt: Date | null;
  timezone: string;
  venue: string;
  capacity: number;
  status: EventStatus;
  organizer: { name: string };
  _count: { registrations: number }; // active registrations only (see eventInclude)
};

/** Prisma include that counts ACTIVE registrations only. */
export const eventInclude = {
  organizer: { select: { name: true } },
  _count: { select: { registrations: { where: { status: "ACTIVE" as const } } } },
};

export function availabilityOf(
  event: Pick<EventRow, "status" | "startsAt" | "capacity">,
  activeRegistrations: number,
  now: Date,
): Availability {
  if (event.status === "CANCELED") return "CANCELED";
  if (event.status === "DRAFT") return "DRAFT";
  if (event.startsAt <= now) return "STARTED";
  if (activeRegistrations >= event.capacity) return "FULL";
  return "OPEN";
}

/** The public shape of an event. Only these fields ever leave the server. */
export function toEventDto(event: EventRow, now = new Date()) {
  const activeRegistrations = event._count.registrations;
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    startsAt: event.startsAt.toISOString(),
    endsAt: event.endsAt?.toISOString() ?? null,
    timezone: event.timezone,
    venue: event.venue,
    capacity: event.capacity,
    status: event.status,
    organizerName: event.organizer.name,
    activeRegistrations,
    placesLeft: Math.max(event.capacity - activeRegistrations, 0),
    availability: availabilityOf(event, activeRegistrations, now),
  };
}

export type EventDto = ReturnType<typeof toEventDto>;

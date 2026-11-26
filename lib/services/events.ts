// Event rules: creation, editing, status changes, listings and the attendee list.
// Every organizer operation is scoped by organizer_id = the signed-in user, so
// another organizer's event behaves exactly like a missing one (404).
import { prisma } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import type { EventStatus } from "@/lib/generated/prisma/enums";
import type { Actor } from "@/lib/auth/guards";
import type { CreateEventInput, UpdateEventInput } from "@/lib/validation/events";
import { eventInclude, toEventDto } from "./event-dto";
import { lockEventRow } from "./locks";

const ALLOWED_STATUS_CHANGES: Record<EventStatus, readonly EventStatus[]> = {
  DRAFT: ["PUBLISHED", "CANCELED"],
  PUBLISHED: ["DRAFT", "CANCELED"],
  CANCELED: [], // final
};

function startMustBeFuture(startsAt: Date, now: Date) {
  if (startsAt <= now) {
    throw new AppError("VALIDATION_ERROR", "Please fix the highlighted fields.", {
      startsLocal: ["Start must be in the future."],
    });
  }
}

export async function createEvent(actor: Actor, input: CreateEventInput) {
  startMustBeFuture(input.startsAt, new Date());
  const event = await prisma.event.create({
    data: { ...input, organizerId: actor.id },
    include: eventInclude,
  });
  return toEventDto(event);
}

export async function updateEvent(actor: Actor, eventId: string, input: UpdateEventInput) {
  const now = new Date();
  const event = await prisma.$transaction(async (tx) => {
    // Lock the row so a registration cannot slip in between our count and our
    // capacity update (registrations take the same lock).
    const isOwned = await lockEventRow(tx, eventId, actor.id);
    if (!isOwned) throw notFound("Event");

    const current = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    const activeRegistrations = await tx.registration.count({
      where: { eventId, status: "ACTIVE" },
    });

    if (current.status === "CANCELED") {
      throw new AppError("EVENT_CANCELED", "Canceled events can't be changed.");
    }

    if (input.capacity !== undefined && input.capacity < activeRegistrations) {
      const message = `Capacity can't be lower than the ${activeRegistrations} active registrations.`;
      throw new AppError("CAPACITY_BELOW_REGISTRATIONS", message, { capacity: [message] });
    }

    const isTimeChanged =
      input.startsAt !== undefined && input.startsAt.getTime() !== current.startsAt.getTime();
    if (isTimeChanged && input.startsAt) startMustBeFuture(input.startsAt, now);

    if (input.status !== undefined && input.status !== current.status) {
      if (!ALLOWED_STATUS_CHANGES[current.status].includes(input.status)) {
        throw new AppError("INVALID_STATUS_CHANGE", `A ${current.status.toLowerCase()} event can't become ${input.status.toLowerCase()}.`);
      }
      if (input.status === "DRAFT" && activeRegistrations > 0) {
        throw new AppError(
          "INVALID_STATUS_CHANGE",
          "This event has registrations, so it can't go back to draft. Cancel it instead.",
        );
      }
      const startsAt = input.startsAt ?? current.startsAt;
      if (input.status === "PUBLISHED" && startsAt <= now) {
        throw new AppError("INVALID_STATUS_CHANGE", "An event that has already started can't be published.");
      }
    }

    return tx.event.update({ where: { id: eventId }, data: input, include: eventInclude });
  });
  return toEventDto(event, now);
}

/**
 * Permanently deletes one of my events, with its images and registrations.
 * A published event that people are registered for must be canceled first,
 * so attendees are never dropped without the event showing as canceled.
 * Takes the event row lock, so a registration can't slip in mid-delete.
 */
export async function deleteEvent(actor: Actor, eventId: string) {
  return prisma.$transaction(async (tx) => {
    if (!(await lockEventRow(tx, eventId, actor.id))) throw notFound("Event");
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId }, select: { status: true, title: true } });
    const activeRegistrations = await tx.registration.count({ where: { eventId, status: "ACTIVE" } });
    if (event.status === "PUBLISHED" && activeRegistrations > 0) {
      throw new AppError(
        "EVENT_HAS_REGISTRATIONS",
        "People are registered for this event. Cancel it first, then you can delete it.",
      );
    }
    // Registrations reference the event with ON DELETE RESTRICT, so remove them
    // explicitly; images are removed by ON DELETE CASCADE.
    await tx.registration.deleteMany({ where: { eventId } });
    await tx.event.delete({ where: { id: eventId } });
    return { id: eventId, title: event.title };
  });
}

/** Public listing: published events that have not started yet, soonest first. */
export async function listPublicEvents() {
  const now = new Date();
  const events = await prisma.event.findMany({
    where: { status: "PUBLISHED", startsAt: { gt: now } },
    orderBy: { startsAt: "asc" },
    include: eventInclude,
  });
  return events.map((event) => toEventDto(event, now));
}

/**
 * One event as a given viewer may see it. Published events are public; a
 * canceled event is also shown to people who registered for it; drafts are
 * visible to their organizer only. Anything else is a 404.
 */
export async function getEventForViewer(viewer: Actor | null, eventId: string) {
  const now = new Date();
  const event = await prisma.event.findUnique({ where: { id: eventId }, include: eventInclude });
  if (!event) throw notFound("Event");

  const isOwner = viewer?.id === event.organizerId;
  const myRegistration =
    viewer?.role === "ATTENDEE"
      ? await prisma.registration.findFirst({
          where: { eventId, attendeeId: viewer.id },
          orderBy: { createdAt: "desc" },
          select: { id: true, status: true, createdAt: true },
        })
      : null;

  const isVisible =
    event.status === "PUBLISHED" ||
    isOwner ||
    (event.status === "CANCELED" && myRegistration !== null);
  if (!isVisible) throw notFound("Event");

  return {
    event: toEventDto(event, now),
    isOwner,
    myRegistration:
      myRegistration?.status === "ACTIVE"
        ? { id: myRegistration.id, registeredAt: myRegistration.createdAt.toISOString() }
        : null,
  };
}

/** The organizer dashboard: all of my events, any status. */
export async function listOrganizerEvents(actor: Actor) {
  const now = new Date();
  const events = await prisma.event.findMany({
    where: { organizerId: actor.id },
    orderBy: { startsAt: "asc" },
    include: eventInclude,
  });
  return events.map((event) => toEventDto(event, now));
}

/** One of my events, for the edit form. */
export async function getOrganizerEvent(actor: Actor, eventId: string) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, organizerId: actor.id },
    include: eventInclude,
  });
  if (!event) throw notFound("Event");
  return toEventDto(event);
}

/** Attendee list for one of my events. Another organizer's event is a 404. */
export async function listAttendees(actor: Actor, eventId: string) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, organizerId: actor.id },
    include: eventInclude,
  });
  if (!event) throw notFound("Event");

  const registrations = await prisma.registration.findMany({
    where: { eventId, status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      createdAt: true,
      attendee: { select: { name: true, email: true } },
    },
  });

  return {
    event: toEventDto(event),
    attendees: registrations.map((registration) => ({
      registrationId: registration.id,
      name: registration.attendee.name,
      email: registration.attendee.email,
      registeredAt: registration.createdAt.toISOString(),
    })),
  };
}

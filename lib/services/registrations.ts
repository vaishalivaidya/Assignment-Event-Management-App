// Registration rules. The capacity guarantee lives here:
//   1. lock the event row (SELECT ... FOR UPDATE), so requests for the same
//      event run one at a time;
//   2. check status, start time, duplicates and the active count;
//   3. insert and commit, which releases the lock for the next request.
// A partial unique index (one ACTIVE row per attendee per event) backs up the
// duplicate check at the database level.
import { prisma } from "@/lib/db";
import { AppError, isUniqueViolation, notFound } from "@/lib/errors";
import type { Actor } from "@/lib/auth/guards";
import { eventInclude, toEventDto } from "./event-dto";
import { lockEventRow } from "./locks";

// Interactive transactions default to waiting 2 s for a connection and running
// at most 5 s. Under a burst of requests for one popular event, requests queue
// on the row lock, so allow more time before giving up.
const TX_OPTIONS = { maxWait: 10_000, timeout: 10_000 };

export async function registerForEvent(actor: Actor, eventId: string) {
  const now = new Date();
  try {
    return await prisma.$transaction(async (tx) => {
      if (!(await lockEventRow(tx, eventId))) throw notFound("Event");

      const event = await tx.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { title: true, status: true, startsAt: true, capacity: true },
      });
      if (event.status === "DRAFT") throw notFound("Event"); // drafts are not public
      if (event.status === "CANCELED") {
        throw new AppError("EVENT_NOT_OPEN", "This event has been canceled.");
      }
      if (event.startsAt <= now) {
        throw new AppError("EVENT_STARTED", "Registration is closed because this event has started.");
      }

      const existing = await tx.registration.findFirst({
        where: { eventId, attendeeId: actor.id, status: "ACTIVE" },
        select: { id: true },
      });
      if (existing) {
        throw new AppError("ALREADY_REGISTERED", "You're already registered for this event.");
      }

      const activeRegistrations = await tx.registration.count({
        where: { eventId, status: "ACTIVE" },
      });
      if (activeRegistrations >= event.capacity) {
        throw new AppError("EVENT_FULL", "Sorry, this event is full.");
      }

      const registration = await tx.registration.create({
        data: { eventId, attendeeId: actor.id },
        select: { id: true, createdAt: true },
      });
      return {
        id: registration.id,
        eventId,
        eventTitle: event.title,
        registeredAt: registration.createdAt.toISOString(),
      };
    }, TX_OPTIONS);
  } catch (error) {
    // Safety net: the partial unique index caught a duplicate the check missed.
    if (isUniqueViolation(error)) {
      throw new AppError("ALREADY_REGISTERED", "You're already registered for this event.");
    }
    throw error;
  }
}

export async function cancelRegistration(actor: Actor, registrationId: string) {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    // Scoped to the signed-in attendee: someone else's registration is a 404.
    const registration = await tx.registration.findFirst({
      where: { id: registrationId, attendeeId: actor.id },
      select: { eventId: true },
    });
    if (!registration) throw notFound("Registration");

    // Same lock as registering, so a cancel and a registration for the last
    // place are ordered, never interleaved.
    await lockEventRow(tx, registration.eventId);
    const event = await tx.event.findUniqueOrThrow({
      where: { id: registration.eventId },
      select: { title: true, startsAt: true, status: true },
    });
    if (event.status !== "CANCELED" && event.startsAt <= now) {
      throw new AppError("EVENT_STARTED", "This event has started, so the registration can't be canceled.");
    }

    // Only flips an ACTIVE row; canceling twice is harmless (idempotent).
    await tx.registration.updateMany({
      where: { id: registrationId, status: "ACTIVE" },
      data: { status: "CANCELED", canceledAt: now },
    });
    const updated = await tx.registration.findUniqueOrThrow({
      where: { id: registrationId },
      select: { id: true, status: true, canceledAt: true },
    });
    return {
      id: updated.id,
      status: updated.status,
      canceledAt: updated.canceledAt?.toISOString() ?? null,
      eventTitle: event.title,
    };
  }, TX_OPTIONS);
}

/** All of my registrations with their events, soonest event first. */
export async function listMyRegistrations(actor: Actor) {
  const now = new Date();
  const registrations = await prisma.registration.findMany({
    where: { attendeeId: actor.id },
    orderBy: [{ event: { startsAt: "asc" } }, { createdAt: "desc" }],
    select: {
      id: true,
      status: true,
      createdAt: true,
      canceledAt: true,
      event: { include: eventInclude },
    },
  });
  return registrations.map((registration) => {
    const event = toEventDto(registration.event, now);
    const isUpcoming =
      registration.status === "ACTIVE" &&
      event.status !== "CANCELED" &&
      registration.event.startsAt > now;
    return {
      id: registration.id,
      status: registration.status,
      registeredAt: registration.createdAt.toISOString(),
      canceledAt: registration.canceledAt?.toISOString() ?? null,
      isUpcoming,
      event,
    };
  });
}

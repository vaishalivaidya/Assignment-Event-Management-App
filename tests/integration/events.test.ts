// Event rules against a real Postgres database: ownership, capacity edits,
// status changes and public visibility.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  createEvent as createEventService,
  getEventForViewer,
  listAttendees,
  listOrganizerEvents,
  listPublicEvents,
  updateEvent,
} from "@/lib/services/events";
import { registerForEvent } from "@/lib/services/registrations";
import { createEventSchema } from "@/lib/validation/events";
import { countBy, createEvent, createUser, createUsers, hoursFromNow, outcome, resetDatabase } from "../helpers";

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe("ownership", () => {
  it("stops one organizer editing, canceling or listing attendees of another's event", async () => {
    const [owner, intruder] = await createUsers("ORGANIZER", 2);
    const event = await createEvent(owner!);

    expect(await outcome(updateEvent(intruder!, event.id, { title: "Hacked" }))).toBe("NOT_FOUND");
    expect(await outcome(updateEvent(intruder!, event.id, { status: "CANCELED" }))).toBe("NOT_FOUND");
    expect(await outcome(listAttendees(intruder!, event.id))).toBe("NOT_FOUND");

    const unchanged = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(unchanged.title).toBe("Test event");
    expect(unchanged.status).toBe("PUBLISHED");
  });

  it("shows the owner the attendee list with name, email and registration time", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner);
    const attendee = await createUser("ATTENDEE", "Asha");
    await registerForEvent(attendee, event.id);

    const { attendees } = await listAttendees(owner, event.id);
    expect(attendees).toEqual([
      { registrationId: expect.any(String), name: "Asha", email: attendee.email, registeredAt: expect.any(String) },
    ]);
  });

  it("lists only my own events on the dashboard, with counts", async () => {
    const [me, other] = await createUsers("ORGANIZER", 2);
    const mine = await createEvent(me!, { capacity: 4 });
    await createEvent(other!);
    await registerForEvent(await createUser("ATTENDEE"), mine.id);

    const events = await listOrganizerEvents(me!);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ capacity: 4, activeRegistrations: 1, placesLeft: 3 });
  });
});

describe("capacity edits", () => {
  it("refuses to reduce capacity below active registrations", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner, { capacity: 5 });
    for (const attendee of await createUsers("ATTENDEE", 3)) await registerForEvent(attendee, event.id);

    expect(await outcome(updateEvent(owner, event.id, { capacity: 2 }))).toBe("CAPACITY_BELOW_REGISTRATIONS");
    expect(await outcome(updateEvent(owner, event.id, { capacity: 3 }))).toBe("OK");
  });

  it("cannot be raced: capacity cut and registrations at the same time never overbook", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner, { capacity: 10 });
    const attendees = await createUsers("ATTENDEE", 10);

    const [cut, ...registrations] = await Promise.all([
      outcome(updateEvent(owner, event.id, { capacity: 3 })),
      ...attendees.map((a) => outcome(registerForEvent(a, event.id))),
    ]);

    const final = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    const active = await prisma.registration.count({ where: { eventId: event.id, status: "ACTIVE" } });
    expect(active).toBeLessThanOrEqual(final.capacity);
    // Either the cut ran first (3 places, rest full) or too late (refused).
    if (cut === "OK") expect(countBy(registrations)).toEqual({ OK: 3, EVENT_FULL: 7 });
    else expect(cut).toBe("CAPACITY_BELOW_REGISTRATIONS");
  });

  it("is backed by a database CHECK constraint", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner);
    await expect(prisma.event.update({ where: { id: event.id }, data: { capacity: 0 } })).rejects.toThrow();
  });
});

describe("creating and status changes", () => {
  const input = {
    title: "New event",
    description: "Details",
    venue: "Somewhere",
    capacity: 10,
    timezone: "Asia/Kolkata",
  };

  it("creates an event owned by the signed-in organizer", async () => {
    const owner = await createUser("ORGANIZER");
    const parsed = createEventSchema.parse({ ...input, startsLocal: "2030-05-01T10:00" });
    const event = await createEventService(owner, parsed);
    const row = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(row.organizerId).toBe(owner.id);
    expect(event.status).toBe("DRAFT");
  });

  it("refuses a start time in the past", async () => {
    const owner = await createUser("ORGANIZER");
    const parsed = createEventSchema.parse({ ...input, startsLocal: "2020-05-01T10:00" });
    expect(await outcome(createEventService(owner, parsed))).toBe("VALIDATION_ERROR");
  });

  it("treats canceled as final", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner, { status: "CANCELED" });
    expect(await outcome(updateEvent(owner, event.id, { status: "PUBLISHED" }))).toBe("EVENT_CANCELED");
    expect(await outcome(updateEvent(owner, event.id, { title: "Renamed" }))).toBe("EVENT_CANCELED");
  });

  it("does not send an event with registrations back to draft", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner);
    await registerForEvent(await createUser("ATTENDEE"), event.id);
    expect(await outcome(updateEvent(owner, event.id, { status: "DRAFT" }))).toBe("INVALID_STATUS_CHANGE");
  });

  it("does not publish an event that has already started", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner, { status: "DRAFT", startsAt: hoursFromNow(-2) });
    expect(await outcome(updateEvent(owner, event.id, { status: "PUBLISHED" }))).toBe("INVALID_STATUS_CHANGE");
  });
});

describe("public visibility", () => {
  it("lists only published events that have not started", async () => {
    const owner = await createUser("ORGANIZER");
    await createEvent(owner, { title: "Published" });
    await createEvent(owner, { title: "Draft", status: "DRAFT" });
    await createEvent(owner, { title: "Canceled", status: "CANCELED" });
    await createEvent(owner, { title: "Started", startsAt: hoursFromNow(-1) });

    const titles = (await listPublicEvents()).map((e) => e.title);
    expect(titles).toEqual(["Published"]);
  });

  it("hides drafts from everyone but their organizer", async () => {
    const [owner, other] = await createUsers("ORGANIZER", 2);
    const attendee = await createUser("ATTENDEE");
    const draft = await createEvent(owner!, { status: "DRAFT" });

    expect(await outcome(getEventForViewer(null, draft.id))).toBe("NOT_FOUND");
    expect(await outcome(getEventForViewer(attendee, draft.id))).toBe("NOT_FOUND");
    expect(await outcome(getEventForViewer(other!, draft.id))).toBe("NOT_FOUND");
    expect((await getEventForViewer(owner!, draft.id)).isOwner).toBe(true);
  });

  it("reports places left and why an event is not open", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner, { capacity: 1 });
    const attendee = await createUser("ATTENDEE");
    await registerForEvent(attendee, event.id);

    const view = await getEventForViewer(attendee, event.id);
    expect(view.event).toMatchObject({ placesLeft: 0, availability: "FULL" });
    expect(view.myRegistration).not.toBeNull();
  });
});

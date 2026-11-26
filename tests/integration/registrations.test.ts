// Registration rules against a real Postgres database: concurrency,
// duplicates, capacity, availability and ownership.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { cancelRegistration, listMyRegistrations, registerForEvent } from "@/lib/services/registrations";
import {
  activeCount,
  countBy,
  createEvent,
  createUser,
  createUsers,
  hoursFromNow,
  outcome,
  resetDatabase,
} from "../helpers";

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe("concurrent registration", () => {
  it("gives the last place to exactly one of 20 simultaneous attendees", async () => {
    const organizer = await createUser("ORGANIZER");
    const event = await createEvent(organizer, { capacity: 1 });
    const attendees = await createUsers("ATTENDEE", 20);

    const results = await Promise.all(attendees.map((a) => outcome(registerForEvent(a, event.id))));

    expect(countBy(results)).toEqual({ OK: 1, EVENT_FULL: 19 });
    expect(await activeCount(event.id)).toBe(1);
  });

  it("never exceeds capacity: 30 requests for 5 places", async () => {
    const organizer = await createUser("ORGANIZER");
    const event = await createEvent(organizer, { capacity: 5 });
    const attendees = await createUsers("ATTENDEE", 30);

    const results = await Promise.all(attendees.map((a) => outcome(registerForEvent(a, event.id))));

    expect(countBy(results)).toEqual({ OK: 5, EVENT_FULL: 25 });
    expect(await activeCount(event.id)).toBe(5);
  });

  it("creates one registration when the same attendee sends 10 requests at once", async () => {
    const organizer = await createUser("ORGANIZER");
    const event = await createEvent(organizer, { capacity: 50 });
    const attendee = await createUser("ATTENDEE");

    const results = await Promise.all(
      Array.from({ length: 10 }, () => outcome(registerForEvent(attendee, event.id))),
    );

    expect(countBy(results)).toEqual({ OK: 1, ALREADY_REGISTERED: 9 });
    expect(await activeCount(event.id)).toBe(1);
  });

  it("keeps the count right when cancels and registrations interleave", async () => {
    const organizer = await createUser("ORGANIZER");
    const event = await createEvent(organizer, { capacity: 3 });
    const [first, second, third, ...newcomers] = await createUsers("ATTENDEE", 10);
    const registered = await Promise.all([first!, second!, third!].map((a) => registerForEvent(a, event.id)));

    // Two people cancel while seven others try to grab places.
    const [, , ...newcomerResults] = await Promise.all([
      cancelRegistration(first!, registered[0]!.id),
      cancelRegistration(second!, registered[1]!.id),
      ...newcomers.map((a) => outcome(registerForEvent(a, event.id))),
    ]);

    // Which newcomers win depends on timing, but the books must balance:
    // the one remaining original holder plus every successful newcomer.
    const newcomersIn = (newcomerResults as string[]).filter((r) => r === "OK").length;
    const finalCount = await activeCount(event.id);
    expect(finalCount).toBe(1 + newcomersIn);
    expect(finalCount).toBeLessThanOrEqual(3);
  });
});

describe("duplicate prevention", () => {
  it("rejects a second registration by the same attendee", async () => {
    const organizer = await createUser("ORGANIZER");
    const event = await createEvent(organizer);
    const attendee = await createUser("ATTENDEE");

    await registerForEvent(attendee, event.id);
    expect(await outcome(registerForEvent(attendee, event.id))).toBe("ALREADY_REGISTERED");
  });

  it("allows registering again after canceling", async () => {
    const organizer = await createUser("ORGANIZER");
    const event = await createEvent(organizer);
    const attendee = await createUser("ATTENDEE");

    const first = await registerForEvent(attendee, event.id);
    await cancelRegistration(attendee, first.id);
    await registerForEvent(attendee, event.id);

    const rows = await prisma.registration.findMany({ where: { eventId: event.id } });
    expect(countBy(rows.map((r) => r.status))).toEqual({ ACTIVE: 1, CANCELED: 1 });
  });

  it("is enforced by the database even if the app check is bypassed", async () => {
    const organizer = await createUser("ORGANIZER");
    const event = await createEvent(organizer);
    const attendee = await createUser("ATTENDEE");
    await prisma.registration.create({ data: { eventId: event.id, attendeeId: attendee.id } });

    await expect(
      prisma.registration.create({ data: { eventId: event.id, attendeeId: attendee.id } }),
    ).rejects.toThrow();
  });
});

describe("capacity and availability", () => {
  it("releases a place when a registration is canceled", async () => {
    const organizer = await createUser("ORGANIZER");
    const event = await createEvent(organizer, { capacity: 1 });
    const [holder, waiting] = await createUsers("ATTENDEE", 2);

    const registration = await registerForEvent(holder!, event.id);
    expect(await outcome(registerForEvent(waiting!, event.id))).toBe("EVENT_FULL");

    await cancelRegistration(holder!, registration.id);
    expect(await outcome(registerForEvent(waiting!, event.id))).toBe("OK");
  });

  it("does not accept registrations for draft, canceled or started events", async () => {
    const organizer = await createUser("ORGANIZER");
    const attendee = await createUser("ATTENDEE");
    const draft = await createEvent(organizer, { status: "DRAFT" });
    const canceled = await createEvent(organizer, { status: "CANCELED" });
    const started = await createEvent(organizer, { startsAt: hoursFromNow(-1) });

    expect(await outcome(registerForEvent(attendee, draft.id))).toBe("NOT_FOUND");
    expect(await outcome(registerForEvent(attendee, canceled.id))).toBe("EVENT_NOT_OPEN");
    expect(await outcome(registerForEvent(attendee, started.id))).toBe("EVENT_STARTED");
  });

  it("returns NOT_FOUND for an event that does not exist", async () => {
    const attendee = await createUser("ATTENDEE");
    const missing = "00000000-0000-4000-8000-000000000000";
    expect(await outcome(registerForEvent(attendee, missing))).toBe("NOT_FOUND");
  });
});

describe("canceling", () => {
  it("lets an attendee cancel only their own registration", async () => {
    const organizer = await createUser("ORGANIZER");
    const event = await createEvent(organizer);
    const [owner, other] = await createUsers("ATTENDEE", 2);
    const registration = await registerForEvent(owner!, event.id);

    expect(await outcome(cancelRegistration(other!, registration.id))).toBe("NOT_FOUND");
    expect(await activeCount(event.id)).toBe(1);
  });

  it("is idempotent", async () => {
    const organizer = await createUser("ORGANIZER");
    const event = await createEvent(organizer);
    const attendee = await createUser("ATTENDEE");
    const registration = await registerForEvent(attendee, event.id);

    await cancelRegistration(attendee, registration.id);
    const again = await cancelRegistration(attendee, registration.id);
    expect(again.status).toBe("CANCELED");
  });

  it("is refused once the event has started", async () => {
    const organizer = await createUser("ORGANIZER");
    const attendee = await createUser("ATTENDEE");
    const event = await createEvent(organizer, { startsAt: hoursFromNow(-1) });
    const registration = await prisma.registration.create({
      data: { eventId: event.id, attendeeId: attendee.id },
    });

    expect(await outcome(cancelRegistration(attendee, registration.id))).toBe("EVENT_STARTED");
  });
});

describe("attendee dashboard", () => {
  it("lists only my registrations and marks which are upcoming", async () => {
    const organizer = await createUser("ORGANIZER");
    const [me, someoneElse] = await createUsers("ATTENDEE", 2);
    const upcoming = await createEvent(organizer, { title: "Upcoming" });
    const canceledEvent = await createEvent(organizer, { title: "Will be canceled" });
    await registerForEvent(me!, upcoming.id);
    await registerForEvent(me!, canceledEvent.id);
    await registerForEvent(someoneElse!, upcoming.id);
    await prisma.event.update({ where: { id: canceledEvent.id }, data: { status: "CANCELED" } });

    const mine = await listMyRegistrations(me!);

    expect(mine).toHaveLength(2);
    expect(mine.find((r) => r.event.title === "Upcoming")?.isUpcoming).toBe(true);
    expect(mine.find((r) => r.event.title === "Will be canceled")?.isUpcoming).toBe(false);
  });
});

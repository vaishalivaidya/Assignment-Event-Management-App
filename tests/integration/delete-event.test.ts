// Deleting events: who may delete, the "cancel first" rule, what goes with
// the event, and a delete racing a registration.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { DELETE as deleteRoute } from "@/app/api/events/[id]/route";
import { prisma } from "@/lib/db";
import { deleteEvent, updateEvent } from "@/lib/services/events";
import { uploadEventImage } from "@/lib/services/images";
import { registerForEvent } from "@/lib/services/registrations";
import { createEvent, createUser, idParams, outcome, request, resetDatabase } from "../helpers";

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

const png = () => {
  const data = new Uint8Array(64);
  data.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return data;
};

describe("deleting an event", () => {
  it("removes a draft together with its images", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner, { status: "DRAFT" });
    await uploadEventImage(owner, event.id, "cover", png());

    await deleteEvent(owner, event.id);

    expect(await prisma.event.findUnique({ where: { id: event.id } })).toBeNull();
    expect(await prisma.eventImage.count({ where: { eventId: event.id } })).toBe(0);
  });

  it("allows deleting a published event nobody registered for", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner);
    expect(await outcome(deleteEvent(owner, event.id))).toBe("OK");
  });

  it("refuses a published event with registrations until it is canceled", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner);
    await registerForEvent(await createUser("ATTENDEE"), event.id);

    expect(await outcome(deleteEvent(owner, event.id))).toBe("EVENT_HAS_REGISTRATIONS");

    await updateEvent(owner, event.id, { status: "CANCELED" });
    expect(await outcome(deleteEvent(owner, event.id))).toBe("OK");
    expect(await prisma.registration.count({ where: { eventId: event.id } })).toBe(0);
  });

  it("stops another organizer deleting your event", async () => {
    const owner = await createUser("ORGANIZER");
    const intruder = await createUser("ORGANIZER");
    const event = await createEvent(owner, { status: "DRAFT" });

    expect(await outcome(deleteEvent(intruder, event.id))).toBe("NOT_FOUND");
    expect(await prisma.event.findUnique({ where: { id: event.id } })).not.toBeNull();
  });

  it("never leaves a registration on a deleted event when both happen at once", async () => {
    const owner = await createUser("ORGANIZER");
    const attendee = await createUser("ATTENDEE");
    const event = await createEvent(owner, { capacity: 10 });

    const [registered, deleted] = await Promise.all([
      outcome(registerForEvent(attendee, event.id)),
      outcome(deleteEvent(owner, event.id)),
    ]);

    // Either the registration got in first (so the delete is refused), or the
    // delete did (so the registration finds no event). Never both.
    if (registered === "OK") {
      expect(deleted).toBe("EVENT_HAS_REGISTRATIONS");
      expect(await prisma.event.findUnique({ where: { id: event.id } })).not.toBeNull();
    } else {
      expect([registered, deleted]).toEqual(["NOT_FOUND", "OK"]);
      expect(await prisma.registration.count({ where: { eventId: event.id } })).toBe(0);
    }
  });
});

describe("through the API", () => {
  it("lets only the owning organizer delete", async () => {
    const owner = await createUser("ORGANIZER");
    const attendee = await createUser("ATTENDEE");
    const event = await createEvent(owner, { status: "DRAFT" });

    expect((await deleteRoute(await request("DELETE", `/api/events/${event.id}`), idParams(event.id))).status).toBe(401);
    expect(
      (await deleteRoute(await request("DELETE", `/api/events/${event.id}`, { actor: attendee }), idParams(event.id))).status,
    ).toBe(403);

    const res = await deleteRoute(await request("DELETE", `/api/events/${event.id}`, { actor: owner }), idParams(event.id));
    expect(res.status).toBe(200);
    expect(await prisma.event.count()).toBe(0);
  });

  it("returns 409 with a clear message when people are registered", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner);
    await registerForEvent(await createUser("ATTENDEE"), event.id);

    const res = await deleteRoute(await request("DELETE", `/api/events/${event.id}`, { actor: owner }), idParams(event.id));
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe("EVENT_HAS_REGISTRATIONS");
  });
});

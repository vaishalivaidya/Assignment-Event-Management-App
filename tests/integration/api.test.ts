// Route-level tests: call the real route handlers with real session cookies,
// to show that sign-in, role and ownership checks live in the backend.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as signup } from "@/app/api/auth/signup/route";
import { GET as getAttendees } from "@/app/api/events/[id]/attendees/route";
import { POST as register } from "@/app/api/events/[id]/registrations/route";
import { GET as getEvent, PATCH as patchEvent } from "@/app/api/events/[id]/route";
import { GET as listEvents, POST as createEventRoute } from "@/app/api/events/route";
import { GET as myRegistrations } from "@/app/api/me/registrations/route";
import { DELETE as cancel } from "@/app/api/registrations/[id]/route";
import { prisma } from "@/lib/db";
import { createEvent, createUser, idParams, PASSWORD, request, resetDatabase } from "../helpers";

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

const body = async (response: Response) => (await response.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- test-only JSON access

describe("authentication", () => {
  it("signs up, sets an HttpOnly session cookie and logs in", async () => {
    const res = await signup(
      await request("POST", "/api/auth/signup", {
        body: { name: "Asha", email: "Asha@Test.Local", password: PASSWORD, role: "ATTENDEE" },
      }),
      undefined,
    );
    expect(res.status).toBe(201);
    expect(res.headers.get("set-cookie")).toMatch(/session=.+HttpOnly/i);
    expect((await body(res)).user).not.toHaveProperty("passwordHash");

    const ok = await login(
      await request("POST", "/api/auth/login", { body: { email: "asha@test.local", password: PASSWORD } }),
      undefined,
    );
    expect(ok.status).toBe(200);

    const bad = await login(
      await request("POST", "/api/auth/login", { body: { email: "asha@test.local", password: "wrong-password" } }),
      undefined,
    );
    expect(bad.status).toBe(401);
    expect((await body(bad)).error.code).toBe("INVALID_CREDENTIALS");
  });

  it("refuses a duplicate email", async () => {
    const existing = await createUser("ATTENDEE");
    const res = await signup(
      await request("POST", "/api/auth/signup", {
        body: { name: "Copy", email: existing.email, password: PASSWORD, role: "ATTENDEE" },
      }),
      undefined,
    );
    expect(res.status).toBe(409);
    expect((await body(res)).error.code).toBe("EMAIL_TAKEN");
  });

  it("returns 401 on protected routes without a session, or with a forged cookie", async () => {
    const organizer = await createUser("ORGANIZER");
    const event = await createEvent(organizer);

    expect((await createEventRoute(await request("POST", "/api/events", { body: {} }), undefined)).status).toBe(401);
    expect((await register(await request("POST", `/api/events/${event.id}/registrations`), idParams(event.id))).status).toBe(401);

    const forged = await request("GET", "/api/me/registrations", { headers: { cookie: "session=not-a-real-token" } });
    expect((await myRegistrations(forged, undefined)).status).toBe(401);
  });
});

describe("roles", () => {
  it("stops attendees creating events and organizers registering", async () => {
    const organizer = await createUser("ORGANIZER");
    const attendee = await createUser("ATTENDEE");
    const event = await createEvent(organizer);

    const create = await createEventRoute(await request("POST", "/api/events", { actor: attendee, body: {} }), undefined);
    expect(create.status).toBe(403);

    const reg = await register(
      await request("POST", `/api/events/${event.id}/registrations`, { actor: organizer }),
      idParams(event.id),
    );
    expect(reg.status).toBe(403);
  });
});

describe("ownership through the API", () => {
  it("returns 404 when an organizer requests another organizer's attendee list or edits their event", async () => {
    const owner = await createUser("ORGANIZER");
    const intruder = await createUser("ORGANIZER");
    const event = await createEvent(owner);

    const list = await getAttendees(
      await request("GET", `/api/events/${event.id}/attendees`, { actor: intruder }),
      idParams(event.id),
    );
    expect(list.status).toBe(404);

    const edit = await patchEvent(
      await request("PATCH", `/api/events/${event.id}`, { actor: intruder, body: { status: "CANCELED" } }),
      idParams(event.id),
    );
    expect(edit.status).toBe(404);

    const ownList = await getAttendees(
      await request("GET", `/api/events/${event.id}/attendees`, { actor: owner }),
      idParams(event.id),
    );
    expect(ownList.status).toBe(200);
  });

  it("returns 404 when an attendee cancels someone else's registration", async () => {
    const organizer = await createUser("ORGANIZER");
    const [owner, other] = [await createUser("ATTENDEE"), await createUser("ATTENDEE")];
    const event = await createEvent(organizer);
    const created = await register(
      await request("POST", `/api/events/${event.id}/registrations`, { actor: owner }),
      idParams(event.id),
    );
    const registrationId = (await body(created)).registration.id as string;

    const res = await cancel(
      await request("DELETE", `/api/registrations/${registrationId}`, { actor: other }),
      idParams(registrationId),
    );
    expect(res.status).toBe(404);

    const own = await cancel(
      await request("DELETE", `/api/registrations/${registrationId}`, { actor: owner }),
      idParams(registrationId),
    );
    expect(own.status).toBe(200);
  });

  it("ignores an organizerId sent in the body", async () => {
    const me = await createUser("ORGANIZER");
    const victim = await createUser("ORGANIZER");
    const res = await createEventRoute(
      await request("POST", "/api/events", {
        actor: me,
        body: {
          organizerId: victim.id,
          title: "Mine",
          description: "d",
          venue: "v",
          capacity: 5,
          startsLocal: "2030-01-01T10:00",
          timezone: "Asia/Kolkata",
        },
      }),
      undefined,
    );
    expect(res.status).toBe(201);
    const row = await prisma.event.findUniqueOrThrow({ where: { id: (await body(res)).event.id } });
    expect(row.organizerId).toBe(me.id);
  });
});

describe("errors and responses", () => {
  it("returns 422 with per-field messages for invalid event data", async () => {
    const organizer = await createUser("ORGANIZER");
    const res = await createEventRoute(
      await request("POST", "/api/events", {
        actor: organizer,
        body: { title: "", capacity: 0, timezone: "Nowhere/City", startsLocal: "" },
      }),
      undefined,
    );
    expect(res.status).toBe(422);
    const { error } = await body(res);
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(Object.keys(error.fields)).toEqual(expect.arrayContaining(["title", "capacity", "timezone"]));
  });

  it("returns 409 with a clear message when the event is full", async () => {
    const organizer = await createUser("ORGANIZER");
    const event = await createEvent(organizer, { capacity: 1 });
    const [first, second] = [await createUser("ATTENDEE"), await createUser("ATTENDEE")];
    await register(await request("POST", `/api/events/${event.id}/registrations`, { actor: first }), idParams(event.id));

    const res = await register(
      await request("POST", `/api/events/${event.id}/registrations`, { actor: second }),
      idParams(event.id),
    );
    expect(res.status).toBe(409);
    expect((await body(res)).error).toEqual({ code: "EVENT_FULL", message: "Sorry, this event is full." });
  });

  it("blocks cross-site state-changing requests", async () => {
    const organizer = await createUser("ORGANIZER");
    const attendee = await createUser("ATTENDEE");
    const event = await createEvent(organizer);
    const res = await register(
      await request("POST", `/api/events/${event.id}/registrations`, {
        actor: attendee,
        headers: { origin: "https://evil.example" },
      }),
      idParams(event.id),
    );
    expect(res.status).toBe(403);
  });

  it("returns 404 for a malformed id and never exposes internal fields", async () => {
    expect((await getEvent(await request("GET", "/api/events/123"), idParams("123"))).status).toBe(404);

    const organizer = await createUser("ORGANIZER");
    await createEvent(organizer);
    const { events } = await body(await listEvents(await request("GET", "/api/events"), undefined));
    expect(Object.keys(events[0])).not.toContain("organizerId");
    expect(JSON.stringify(events)).not.toContain(organizer.email);
  });
});

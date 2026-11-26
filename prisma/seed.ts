// Demo data for local development. Wipes and recreates everything, so it is
// safe to re-run. Event times are relative to "now" so "upcoming" stays true.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/db";

// Demo-only password, documented in the README. Never use in production.
const DEMO_PASSWORD = "Password123!";
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function fromNow(ms: number): Date {
  return new Date(Date.now() + ms);
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed a production database.");
  }

  await prisma.registration.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const user = (name: string, email: string, role: "ORGANIZER" | "ATTENDEE") =>
    prisma.user.create({ data: { name, email, role, passwordHash } });

  const org1 = await user("Priya Organizer", "organizer1@demo.test", "ORGANIZER");
  const org2 = await user("Rahul Organizer", "organizer2@demo.test", "ORGANIZER");
  const att1 = await user("Asha Attendee", "attendee1@demo.test", "ATTENDEE");
  const att2 = await user("Ben Attendee", "attendee2@demo.test", "ATTENDEE");
  const att3 = await user("Chen Attendee", "attendee3@demo.test", "ATTENDEE");

  const event = (data: {
    organizerId: string;
    title: string;
    description: string;
    startsAt: Date;
    endsAt?: Date;
    timezone: string;
    venue: string;
    capacity: number;
    status: "DRAFT" | "PUBLISHED" | "CANCELED";
  }) => prisma.event.create({ data });

  // Published, plenty of room.
  await event({
    organizerId: org1.id,
    title: "React Meetup Pune",
    description:
      "An evening of short talks on React Server Components, testing and performance, followed by networking.",
    startsAt: fromNow(7 * DAY_MS),
    endsAt: fromNow(7 * DAY_MS + 3 * HOUR_MS),
    timezone: "Asia/Kolkata",
    venue: "Hinjewadi Tech Park, Pune",
    capacity: 50,
    status: "PUBLISHED",
  });

  // Published, one place left (2 of 3 taken).
  const nearlyFull = await event({
    organizerId: org1.id,
    title: "Hands-on PostgreSQL Workshop",
    description: "Small-group workshop: indexes, transactions and row locking, with exercises.",
    startsAt: fromNow(10 * DAY_MS),
    endsAt: fromNow(10 * DAY_MS + 4 * HOUR_MS),
    timezone: "Asia/Kolkata",
    venue: "Koregaon Park Co-working, Pune",
    capacity: 3,
    status: "PUBLISHED",
  });

  // Published and full (2 of 2 taken).
  const full = await event({
    organizerId: org1.id,
    title: "Founders Breakfast",
    description: "An informal breakfast for early-stage founders. Very limited seats.",
    startsAt: fromNow(5 * DAY_MS),
    timezone: "Asia/Kolkata",
    venue: "Cafe Arabica, Baner, Pune",
    capacity: 2,
    status: "PUBLISHED",
  });

  // Published, different organizer and time zone.
  const london = await event({
    organizerId: org2.id,
    title: "TypeScript London Online",
    description: "Monthly online meetup about advanced TypeScript patterns.",
    startsAt: fromNow(14 * DAY_MS),
    endsAt: fromNow(14 * DAY_MS + 2 * HOUR_MS),
    timezone: "Europe/London",
    venue: "Online (link sent after registration)",
    capacity: 100,
    status: "PUBLISHED",
  });

  // Draft: must not appear publicly.
  await event({
    organizerId: org1.id,
    title: "Design Systems Day (draft)",
    description: "Still being planned.",
    startsAt: fromNow(30 * DAY_MS),
    timezone: "Asia/Kolkata",
    venue: "TBC",
    capacity: 80,
    status: "DRAFT",
  });

  // Canceled: must not accept registrations; keeps its registration on record.
  const canceled = await event({
    organizerId: org2.id,
    title: "Cloud Cost Clinic (canceled)",
    description: "Canceled because the speaker is unavailable.",
    startsAt: fromNow(3 * DAY_MS),
    timezone: "Asia/Kolkata",
    venue: "Online",
    capacity: 30,
    status: "CANCELED",
  });

  // Published but already started: hidden from listing, registration closed.
  const started = await event({
    organizerId: org1.id,
    title: "Morning Code Review Session",
    description: "Live code review of community pull requests.",
    startsAt: fromNow(-1 * HOUR_MS),
    endsAt: fromNow(2 * HOUR_MS),
    timezone: "Asia/Kolkata",
    venue: "Online",
    capacity: 20,
    status: "PUBLISHED",
  });

  const register = (eventId: string, attendeeId: string) =>
    prisma.registration.create({ data: { eventId, attendeeId } });

  await register(nearlyFull.id, att1.id);
  await register(nearlyFull.id, att2.id);
  await register(full.id, att1.id);
  await register(full.id, att2.id);
  await register(london.id, att1.id);
  await register(canceled.id, att1.id);
  await register(started.id, att3.id);

  // A canceled registration, so the attendee dashboard shows that state.
  await prisma.registration.create({
    data: { eventId: london.id, attendeeId: att3.id, status: "CANCELED", canceledAt: new Date() },
  });

  console.log("Seeded 5 users and 7 events. Password for every demo account:", DEMO_PASSWORD);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

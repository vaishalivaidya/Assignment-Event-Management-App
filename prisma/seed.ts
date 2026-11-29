// Demo data for local development. Wipes and recreates everything, so it is
// safe to re-run. Events are scheduled N days from today, so "upcoming" stays true.
import "dotenv/config";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import bcrypt from "bcryptjs";
import { utcToZonedLocal, zonedLocalToUtc } from "../lib/datetime";
import { prisma } from "../lib/db";

// Demo-only password, documented in the README. Never use in production.
const DEMO_PASSWORD = "Password123!";
const HOUR_MS = 60 * 60 * 1000;

function fromNow(ms: number): Date {
  return new Date(Date.now() + ms);
}

/** A wall-clock time ("18:30") in `timeZone`, `days` days after today there. */
function at(days: number, time: string, timeZone: string): Date {
  const today = utcToZonedLocal(new Date(), timeZone).slice(0, 10);
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return zonedLocalToUtc(`${date.toISOString().slice(0, 10)}T${time}`, timeZone)!;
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
  const react = await event({
    organizerId: org1.id,
    title: "React Meetup Pune",
    description:
      "An evening of short talks on React Server Components, testing and performance, followed by networking.",
    startsAt: at(7, "18:30", "Asia/Kolkata"),
    endsAt: at(7, "21:00", "Asia/Kolkata"),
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
    startsAt: at(10, "10:00", "Asia/Kolkata"),
    endsAt: at(10, "14:00", "Asia/Kolkata"),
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
    startsAt: at(5, "08:30", "Asia/Kolkata"),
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
    startsAt: at(14, "18:30", "Europe/London"),
    endsAt: at(14, "20:30", "Europe/London"),
    timezone: "Europe/London",
    venue: "Online (link sent after registration)",
    capacity: 100,
    status: "PUBLISHED",
  });

  // Draft: must not appear publicly.
  const draft = await event({
    organizerId: org1.id,
    title: "Design Systems Day (draft)",
    description: "Still being planned.",
    startsAt: at(30, "10:00", "Asia/Kolkata"),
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
    startsAt: at(3, "16:00", "Asia/Kolkata"),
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

  // Photos from Unsplash (free licence; credits in README): a cover for every
  // event and a three-photo gallery for the React meetup.
  const image = (eventId: string, isCover: boolean, file: string) => {
    const data = new Uint8Array(readFileSync(join(process.cwd(), "prisma", "demo-images", file)));
    return prisma.eventImage.create({ data: { eventId, isCover, mimeType: "image/jpeg", sizeBytes: data.byteLength, data } });
  };
  await image(react.id, true, "react-cover.jpg");
  await image(nearlyFull.id, true, "postgres-workshop.jpg");
  await image(full.id, true, "founders-breakfast.jpg");
  await image(london.id, true, "typescript-london.jpg");
  await image(draft.id, true, "design-systems-day.jpg");
  await image(canceled.id, true, "cloud-cost-clinic.jpg");
  await image(started.id, true, "code-review.jpg");
  await image(react.id, false, "react-gallery-1.jpg");
  await image(react.id, false, "react-gallery-2.jpg");
  await image(react.id, false, "react-gallery-3.jpg");

  console.log("Seeded 5 users, 7 events and 10 photos. Password for every demo account:", DEMO_PASSWORD);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

// Test helpers: database reset, data factories and HTTP request builders.
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import type { Actor } from "@/lib/auth/guards";
import type { EventStatus, Role } from "@/lib/generated/prisma/enums";

export const PASSWORD = "Password123!";
// Low cost factor: tests create many users and do not need slow hashes.
const PASSWORD_HASH = bcrypt.hashSync(PASSWORD, 4);
const HOUR_MS = 60 * 60 * 1000;

export const hoursFromNow = (hours: number) => new Date(Date.now() + hours * HOUR_MS);

export async function resetDatabase() {
  await prisma.$executeRaw`TRUNCATE TABLE registrations, events, users CASCADE`;
}

let userCounter = 0;

export async function createUser(role: Role, name?: string): Promise<Actor> {
  userCounter += 1;
  const label = name ?? `${role.toLowerCase()} ${userCounter}`;
  return prisma.user.create({
    data: {
      name: label,
      email: `${role.toLowerCase()}${userCounter}.${Date.now()}@test.local`,
      role,
      passwordHash: PASSWORD_HASH,
    },
    select: { id: true, name: true, email: true, role: true },
  });
}

export function createUsers(role: Role, count: number): Promise<Actor[]> {
  return Promise.all(Array.from({ length: count }, () => createUser(role)));
}

export async function createEvent(
  organizer: Actor,
  overrides: Partial<{
    title: string;
    capacity: number;
    status: EventStatus;
    startsAt: Date;
    endsAt: Date | null;
  }> = {},
) {
  return prisma.event.create({
    data: {
      organizerId: organizer.id,
      title: overrides.title ?? "Test event",
      description: "A test event.",
      venue: "Test venue",
      timezone: "Asia/Kolkata",
      capacity: overrides.capacity ?? 10,
      status: overrides.status ?? "PUBLISHED",
      startsAt: overrides.startsAt ?? hoursFromNow(48),
      endsAt: overrides.endsAt ?? null,
    },
  });
}

export const activeCount = (eventId: string) =>
  prisma.registration.count({ where: { eventId, status: "ACTIVE" } });

/** Runs a promise and returns the AppError code it rejected with, or "OK". */
export async function outcome(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return "OK";
  } catch (error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") return code;
    throw error;
  }
}

export function countBy(values: string[]): Record<string, number> {
  return values.reduce<Record<string, number>>((acc, value) => {
    acc[value] = (acc[value] ?? 0) + 1;
    return acc;
  }, {});
}

/** Builds a NextRequest as the browser would send it, optionally signed in as `actor`. */
export async function request(
  method: string,
  path: string,
  options: { actor?: Actor; body?: unknown; headers?: Record<string, string> } = {},
): Promise<NextRequest> {
  const headers = new Headers({ "content-type": "application/json", host: "localhost:3000" });
  for (const [key, value] of Object.entries(options.headers ?? {})) headers.set(key, value);
  if (options.actor) {
    headers.set("cookie", `${SESSION_COOKIE}=${await createSessionToken(options.actor.id)}`);
  }
  return new NextRequest(new URL(path, "http://localhost:3000"), {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

/** Route context for a dynamic [id] segment. */
export const idParams = (id: string) => ({ params: Promise.resolve({ id }) });

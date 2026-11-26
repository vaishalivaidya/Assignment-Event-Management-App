import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { Role } from "@/lib/generated/prisma/enums";
import { readSessionToken, SESSION_COOKIE } from "./session";

/** The signed-in user as the backend sees it. Never built from request input. */
export type Actor = { id: string; name: string; email: string; role: Role };

async function actorFromToken(token: string | undefined): Promise<Actor | null> {
  const userId = await readSessionToken(token);
  if (!userId) return null;
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true },
  });
}

/** For route handlers: reads the session cookie from the request. */
export function getActor(request: NextRequest): Promise<Actor | null> {
  return actorFromToken(request.cookies.get(SESSION_COOKIE)?.value);
}

/** For server components (pages and layouts). Cached per request: header and page share one lookup. */
export const getCurrentActor = cache(async (): Promise<Actor | null> => {
  const store = await cookies();
  return actorFromToken(store.get(SESSION_COOKIE)?.value);
});

export async function requireUser(request: NextRequest): Promise<Actor> {
  const actor = await getActor(request);
  if (!actor) throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  return actor;
}

export async function requireRole(request: NextRequest, role: Role): Promise<Actor> {
  const actor = await requireUser(request);
  if (actor.role !== role) {
    const label = role === "ORGANIZER" ? "organizers" : "attendees";
    throw new AppError("FORBIDDEN", `Only ${label} can do this.`);
  }
  return actor;
}

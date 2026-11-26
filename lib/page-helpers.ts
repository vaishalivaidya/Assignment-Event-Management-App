import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentActor, type Actor } from "@/lib/auth/guards";
import { AppError } from "@/lib/errors";
import type { Role } from "@/lib/generated/prisma/enums";

/** Awaits a service call; a NOT_FOUND AppError renders the 404 page. */
export async function orNotFound<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
}

/**
 * For pages that need a signed-in user with a given role. Signed-out visitors
 * go to the login page and come back afterwards; the wrong role sees a 404.
 * (Page guards are for a good experience; the API checks again on every call.)
 */
export async function requirePageRole(role: Role, returnTo: string): Promise<Actor> {
  await connection(); // per-user pages always render at request time
  const actor = await getCurrentActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  if (actor.role !== role) notFound();
  return actor;
}

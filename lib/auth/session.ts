import { jwtVerify, SignJWT } from "jose";
import { env } from "@/lib/env";

// Stateless session: a signed JWT (HS256) in an HttpOnly cookie. It only
// carries the user id; role and name are re-read from the database on each
// request (see guards.ts), so a role change or deleted user takes effect at once.

export const SESSION_COOKIE = "session";
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

const secretKey = () => new TextEncoder().encode(env().SESSION_SECRET);

export async function createSessionToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(secretKey());
}

/** Returns the user id from a valid token, or null for a missing, forged or expired one. */
export async function readSessionToken(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null; // invalid signature or expired: treat as signed out
  }
}

export function sessionCookieOptions(maxAge = SESSION_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: env().NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

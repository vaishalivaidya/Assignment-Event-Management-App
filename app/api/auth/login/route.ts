import { NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { readJson, route } from "@/lib/http";
import { login } from "@/lib/services/auth";
import { parseOrThrow } from "@/lib/validation";
import { loginSchema } from "@/lib/validation/auth";

export const POST = route(async (request) => {
  const input = parseOrThrow(loginSchema, await readJson(request));
  const user = await login(input);
  const response = NextResponse.json({ user });
  response.cookies.set(SESSION_COOKIE, await createSessionToken(user.id), sessionCookieOptions());
  return response;
});

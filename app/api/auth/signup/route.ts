import { NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { readJson, route } from "@/lib/http";
import { signup } from "@/lib/services/auth";
import { parseOrThrow } from "@/lib/validation";
import { signupSchema } from "@/lib/validation/auth";

export const POST = route(async (request) => {
  const input = parseOrThrow(signupSchema, await readJson(request));
  const user = await signup(input);
  const response = NextResponse.json({ user }, { status: 201 });
  response.cookies.set(SESSION_COOKIE, await createSessionToken(user.id), sessionCookieOptions());
  return response;
});

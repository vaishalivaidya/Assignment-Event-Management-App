import { unstable_rethrow } from "next/navigation";
import type { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";

type Handler<C> = (request: NextRequest, context: C) => Promise<Response>;

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Wraps a route handler with the app's shared behaviour:
 * - blocks cross-site state-changing requests (CSRF defence on top of
 *   SameSite=Lax cookies) by checking the Origin header;
 * - turns AppError into { error: { code, message, fields? } } with its status;
 * - turns anything unexpected into a generic 500 without leaking details.
 */
export function route<C = unknown>(handler: Handler<C>): Handler<C> {
  return async (request, context) => {
    try {
      assertSameOrigin(request);
      return await handler(request, context);
    } catch (error) {
      // Next.js signals things like "this route needs a live request, don't
      // prerender it" by throwing; those must reach Next.js, not become a 500.
      unstable_rethrow(error);
      return errorResponse(error);
    }
  };
}

function assertSameOrigin(request: NextRequest) {
  if (SAFE_METHODS.has(request.method)) return;
  const origin = request.headers.get("origin");
  if (!origin) return; // non-browser clients (curl, tests) send no Origin
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    originHost = "";
  }
  if (originHost !== host) {
    throw new AppError("FORBIDDEN", "Cross-site request blocked.");
  }
}

export function errorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    return Response.json(
      { error: { code: error.code, message: error.message, ...(error.fields && { fields: error.fields }) } },
      { status: error.status },
    );
  }
  // Log the error itself (no request body: it may contain passwords or emails).
  console.error("Unexpected error in route handler:", error);
  return Response.json(
    { error: { code: "INTERNAL", message: "Something went wrong. Please try again." } },
    { status: 500 },
  );
}

/** Reads a JSON body; a missing or malformed body is a validation error, not a 500. */
export async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError("VALIDATION_ERROR", "Request body must be valid JSON.");
  }
}

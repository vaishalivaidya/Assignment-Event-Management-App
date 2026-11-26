// Every expected failure in the app is an AppError with a stable code.
// Route handlers turn it into { error: { code, message, fields? } } with the
// matching HTTP status; anything else becomes a 500 INTERNAL error.

export const ERROR_STATUS = {
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  EMAIL_TAKEN: 409,
  ALREADY_REGISTERED: 409,
  EVENT_FULL: 409,
  EVENT_NOT_OPEN: 409,
  EVENT_STARTED: 409,
  EVENT_CANCELED: 409,
  CAPACITY_BELOW_REGISTRATIONS: 409,
  INVALID_STATUS_CHANGE: 409,
  GALLERY_FULL: 409,
  EVENT_HAS_REGISTRATIONS: 409,
  VALIDATION_ERROR: 422,
  INTERNAL: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

export type FieldErrors = Record<string, string[]>;

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly fields?: FieldErrors;

  constructor(code: ErrorCode, message: string, fields?: FieldErrors) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.fields = fields;
  }

  get status(): number {
    return ERROR_STATUS[this.code];
  }
}

export const notFound = (what = "Resource") => new AppError("NOT_FOUND", `${what} not found.`);

/** Postgres unique violation (23505), as surfaced by Prisma (P2002) or the pg driver. */
export function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = (error as { code?: unknown }).code;
  if (code === "P2002" || code === "23505") return true;
  const cause = (error as { cause?: unknown }).cause;
  return cause !== undefined && cause !== error && isUniqueViolation(cause);
}

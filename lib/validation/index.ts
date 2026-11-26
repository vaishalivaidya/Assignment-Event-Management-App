import { z } from "zod";
import { AppError } from "@/lib/errors";

/** Parses input with a Zod schema; on failure throws VALIDATION_ERROR with per-field messages. */
export function parseOrThrow<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const flat = z.flattenError(result.error);
  const fields: Record<string, string[]> = { ...flat.fieldErrors } as Record<string, string[]>;
  if (flat.formErrors.length > 0) fields._form = flat.formErrors;
  throw new AppError("VALIDATION_ERROR", "Please fix the highlighted fields.", fields);
}

/** Route ids are UUIDs; anything else cannot exist, so it is a 404, not a 422. */
export function parseId(id: string, what: string): string {
  const result = z.uuid().safeParse(id);
  if (!result.success) throw new AppError("NOT_FOUND", `${what} not found.`);
  return result.data;
}

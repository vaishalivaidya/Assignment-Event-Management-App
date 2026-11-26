import { z } from "zod";
import { isValidTimeZone, zonedLocalToUtc } from "@/lib/datetime";

export const MAX_CAPACITY = 100_000;

// Forms send "" for an empty optional field; treat it as "not set".
const emptyToNull = (value: unknown) => (value === "" ? null : value);

const title = z
  .string()
  .trim()
  .min(3, "Title must be at least 3 characters.")
  .max(120, "Title must be at most 120 characters.");
const description = z
  .string()
  .trim()
  .min(1, "Description is required.")
  .max(5000, "Description must be at most 5,000 characters.");
const venue = z
  .string()
  .trim()
  .min(1, "Venue or location is required.")
  .max(200, "Venue must be at most 200 characters.");
const capacity = z.coerce
  .number("Capacity must be a number.")
  .int("Capacity must be a whole number.")
  .min(1, "Capacity must be at least 1.")
  .max(MAX_CAPACITY, `Capacity must be at most ${MAX_CAPACITY.toLocaleString("en-US")}.`);
const startsLocal = z.string().min(1, "Start date and time are required.");
const endsLocal = z.preprocess(emptyToNull, z.string().nullable());
const timezone = z.string().refine(isValidTimeZone, "Choose a valid time zone.");

type TimeFields = { startsLocal?: string; endsLocal?: string | null; timezone?: string };

/** Converts local times + zone to UTC instants, adding field errors to ctx. */
function resolveTimes(value: TimeFields, ctx: z.RefinementCtx) {
  if (value.startsLocal === undefined || value.timezone === undefined) return undefined;
  const startsAt = zonedLocalToUtc(value.startsLocal, value.timezone);
  if (!startsAt) {
    ctx.addIssue({ code: "custom", path: ["startsLocal"], message: "Enter a valid start date and time." });
    return undefined;
  }
  let endsAt: Date | null = null;
  if (value.endsLocal) {
    endsAt = zonedLocalToUtc(value.endsLocal, value.timezone);
    if (!endsAt) {
      ctx.addIssue({ code: "custom", path: ["endsLocal"], message: "Enter a valid end date and time." });
      return undefined;
    }
    if (endsAt <= startsAt) {
      ctx.addIssue({ code: "custom", path: ["endsLocal"], message: "End must be after the start." });
      return undefined;
    }
  }
  return { startsAt, endsAt };
}

export const createEventSchema = z
  .object({
    title,
    description,
    venue,
    capacity,
    startsLocal,
    endsLocal: endsLocal.optional(),
    timezone,
    status: z.enum(["DRAFT", "PUBLISHED"], "Status must be draft or published.").default("DRAFT"),
  })
  .transform((value, ctx) => {
    const times = resolveTimes(value, ctx);
    if (!times) return z.NEVER;
    return {
      title: value.title,
      description: value.description,
      venue: value.venue,
      capacity: value.capacity,
      timezone: value.timezone,
      status: value.status,
      ...times,
    };
  });

/** What an edit may change. Undefined means "leave as is" (Prisma ignores it). */
type EventChanges = {
  title?: string;
  description?: string;
  venue?: string;
  capacity?: number;
  status?: "DRAFT" | "PUBLISHED" | "CANCELED";
  timezone?: string;
  startsAt?: Date;
  endsAt?: Date | null;
};

export const updateEventSchema = z
  .object({
    title: title.optional(),
    description: description.optional(),
    venue: venue.optional(),
    capacity: capacity.optional(),
    startsLocal: startsLocal.optional(),
    endsLocal: endsLocal.optional(),
    timezone: timezone.optional(),
    status: z.enum(["DRAFT", "PUBLISHED", "CANCELED"], "Invalid status.").optional(),
  })
  .transform((value, ctx): EventChanges => {
    const touchesTime =
      value.startsLocal !== undefined || value.endsLocal !== undefined || value.timezone !== undefined;
    // A wall-clock time only means something together with its zone.
    if (touchesTime && (value.startsLocal === undefined || value.timezone === undefined)) {
      ctx.addIssue({
        code: "custom",
        path: ["startsLocal"],
        message: "Send the start time and time zone together.",
      });
      return z.NEVER;
    }
    const changes: EventChanges = {
      title: value.title,
      description: value.description,
      venue: value.venue,
      capacity: value.capacity,
      status: value.status,
    };
    if (!touchesTime) return changes;
    const times = resolveTimes(value, ctx);
    if (!times) return z.NEVER;
    return { ...changes, timezone: value.timezone, ...times };
  });

export type CreateEventInput = z.output<typeof createEventSchema>;
export type UpdateEventInput = z.output<typeof updateEventSchema>;

import { describe, expect, it } from "vitest";
import { createEventSchema, updateEventSchema } from "@/lib/validation/events";
import { signupSchema } from "@/lib/validation/auth";

const valid = {
  title: "React Meetup",
  description: "Talks and networking.",
  venue: "Pune",
  capacity: 50,
  startsLocal: "2027-01-15T18:00",
  endsLocal: "2027-01-15T21:00",
  timezone: "Asia/Kolkata",
};

const fieldErrors = (result: ReturnType<typeof createEventSchema.safeParse>) =>
  result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path.join("."), i.message]));

describe("createEventSchema", () => {
  it("accepts a valid event, converts to UTC and defaults to draft", () => {
    const result = createEventSchema.parse(valid);
    expect(result.startsAt.toISOString()).toBe("2027-01-15T12:30:00.000Z");
    expect(result.endsAt?.toISOString()).toBe("2027-01-15T15:30:00.000Z");
    expect(result.status).toBe("DRAFT");
  });

  it("treats an empty end time as no end time", () => {
    expect(createEventSchema.parse({ ...valid, endsLocal: "" }).endsAt).toBeNull();
  });

  it("requires title, description, venue and start", () => {
    const errors = fieldErrors(
      createEventSchema.safeParse({ ...valid, title: " ", description: "", venue: "", startsLocal: "" }),
    );
    expect(Object.keys(errors)).toEqual(expect.arrayContaining(["title", "description", "venue", "startsLocal"]));
  });

  it.each([0, -5, 2.5, "abc"])("rejects capacity %s", (capacity) => {
    expect(fieldErrors(createEventSchema.safeParse({ ...valid, capacity }))).toHaveProperty("capacity");
  });

  it("rejects an unknown time zone", () => {
    expect(fieldErrors(createEventSchema.safeParse({ ...valid, timezone: "Mars/Base" }))).toHaveProperty("timezone");
  });

  it("rejects an end before the start", () => {
    const errors = fieldErrors(createEventSchema.safeParse({ ...valid, endsLocal: "2027-01-15T17:00" }));
    expect(errors.endsLocal).toBe("End must be after the start.");
  });

  it("does not allow creating an event directly as canceled", () => {
    expect(fieldErrors(createEventSchema.safeParse({ ...valid, status: "CANCELED" }))).toHaveProperty("status");
  });
});

describe("updateEventSchema", () => {
  it("allows a partial update", () => {
    expect(updateEventSchema.parse({ capacity: "20" })).toMatchObject({ capacity: 20 });
  });

  it("requires the time zone together with a new start time", () => {
    expect(updateEventSchema.safeParse({ startsLocal: "2027-01-15T18:00" }).success).toBe(false);
    expect(updateEventSchema.safeParse({ startsLocal: "2027-01-15T18:00", timezone: "Asia/Kolkata" }).success).toBe(
      true,
    );
  });
});

describe("signupSchema", () => {
  it("lowercases the email and validates the role", () => {
    const result = signupSchema.parse({ name: "Asha", email: " Asha@Example.COM ", password: "longenough", role: "ATTENDEE" });
    expect(result.email).toBe("asha@example.com");
    expect(signupSchema.safeParse({ name: "A", email: "a@b.co", password: "longenough", role: "ADMIN" }).success).toBe(
      false,
    );
  });

  it("rejects short passwords", () => {
    expect(signupSchema.safeParse({ name: "A", email: "a@b.co", password: "short", role: "ATTENDEE" }).success).toBe(
      false,
    );
  });
});

import { describe, expect, it } from "vitest";
import { isValidTimeZone, utcToZonedLocal, zonedLocalToUtc } from "@/lib/datetime";

describe("zonedLocalToUtc", () => {
  it("converts India time (UTC+5:30, no DST)", () => {
    expect(zonedLocalToUtc("2027-01-15T18:00", "Asia/Kolkata")?.toISOString()).toBe(
      "2027-01-15T12:30:00.000Z",
    );
  });

  it("uses the right London offset in winter and in summer", () => {
    expect(zonedLocalToUtc("2027-01-15T18:00", "Europe/London")?.toISOString()).toBe(
      "2027-01-15T18:00:00.000Z",
    );
    expect(zonedLocalToUtc("2027-07-15T18:00", "Europe/London")?.toISOString()).toBe(
      "2027-07-15T17:00:00.000Z",
    );
  });

  it("moves a time skipped by a DST change forward past the gap", () => {
    // New York skips 02:00-03:00 on 14 Mar 2027; 02:30 becomes 03:30 EDT.
    const instant = zonedLocalToUtc("2027-03-14T02:30", "America/New_York");
    expect(instant?.toISOString()).toBe("2027-03-14T07:30:00.000Z");
    expect(utcToZonedLocal(instant!, "America/New_York")).toBe("2027-03-14T03:30");
  });

  it("picks the first occurrence of a repeated time when clocks go back", () => {
    // 01:30 happens twice in New York on 7 Nov 2027; the first is EDT (UTC-4).
    expect(zonedLocalToUtc("2027-11-07T01:30", "America/New_York")?.toISOString()).toBe(
      "2027-11-07T05:30:00.000Z",
    );
  });

  it("rejects malformed and impossible dates", () => {
    expect(zonedLocalToUtc("2027-02-31T10:00", "Asia/Kolkata")).toBeNull();
    expect(zonedLocalToUtc("tomorrow at 6", "Asia/Kolkata")).toBeNull();
    expect(zonedLocalToUtc("2027-01-15 18:00", "Asia/Kolkata")).toBeNull();
  });
});

describe("utcToZonedLocal", () => {
  it("round-trips with zonedLocalToUtc", () => {
    for (const zone of ["Asia/Kolkata", "Europe/London", "America/Los_Angeles", "Australia/Sydney"]) {
      const instant = zonedLocalToUtc("2027-06-01T09:15", zone)!;
      expect(utcToZonedLocal(instant, zone)).toBe("2027-06-01T09:15");
    }
  });
});

describe("isValidTimeZone", () => {
  it("accepts IANA names and rejects others", () => {
    expect(isValidTimeZone("Asia/Kolkata")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus_Mons")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });
});

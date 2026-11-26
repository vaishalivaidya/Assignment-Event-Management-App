// Manual concurrency check over real HTTP, for demos and reviewers.
//
//   pnpm dev                       (in one terminal)
//   pnpm race --n 50 --capacity 1  (add --url http://localhost:3100 for another port)
//
// Signs up a fresh organizer and N fresh attendees, creates a published event
// with the given capacity, then fires all N registration requests at the same
// moment and reports how many succeeded. Exits with code 1 if overbooked.
import { utcToZonedLocal } from "../lib/datetime";

function arg(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 && process.argv[index + 1] ? process.argv[index + 1]! : fallback;
}

const BASE_URL = arg("url", "http://localhost:3000");
const ATTENDEES = Number(arg("n", "50"));
const CAPACITY = Number(arg("capacity", "1"));
const RUN_ID = Date.now();
const PASSWORD = "Password123!";
const TIMEZONE = "Asia/Kolkata";

type ApiResult = { status: number; json: Record<string, unknown>; cookie?: string };

async function api(method: string, path: string, body?: unknown, cookie?: string): Promise<ApiResult> {
  const response = await fetch(BASE_URL + path, {
    method,
    headers: { "content-type": "application/json", ...(cookie && { cookie }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: response.status, json, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}

async function signup(name: string, role: "ORGANIZER" | "ATTENDEE"): Promise<string> {
  const email = `${name.toLowerCase().replace(/\s+/g, "-")}.${RUN_ID}@race.test`;
  const result = await api("POST", "/api/auth/signup", { name, email, password: PASSWORD, role });
  if (result.status !== 201 || !result.cookie) throw new Error(`Sign-up failed for ${email}: ${result.status}`);
  return result.cookie;
}

async function main() {
  console.log(`Race test against ${BASE_URL}: ${ATTENDEES} attendees, capacity ${CAPACITY}\n`);

  const organizer = await signup(`Race Organizer`, "ORGANIZER");
  const startsLocal = utcToZonedLocal(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), TIMEZONE);
  const created = await api(
    "POST",
    "/api/events",
    {
      title: `Race test ${RUN_ID}`,
      description: "Created by scripts/race.ts to check the capacity guarantee.",
      venue: "Online",
      capacity: CAPACITY,
      startsLocal,
      timezone: TIMEZONE,
      status: "PUBLISHED",
    },
    organizer,
  );
  if (created.status !== 201) throw new Error(`Could not create event: ${JSON.stringify(created.json)}`);
  const eventId = (created.json.event as { id: string }).id;

  const cookies = await Promise.all(
    Array.from({ length: ATTENDEES }, (_, i) => signup(`Racer ${i + 1}`, "ATTENDEE")),
  );
  console.log(`Created event ${eventId} and ${cookies.length} attendees. Firing all requests at once...\n`);

  const started = performance.now();
  const results = await Promise.all(
    cookies.map((cookie) => api("POST", `/api/events/${eventId}/registrations`, undefined, cookie)),
  );
  const elapsedMs = Math.round(performance.now() - started);

  const tally = new Map<string, number>();
  for (const result of results) {
    const label =
      result.status === 201 ? "201 registered" : `${result.status} ${(result.json.error as { code?: string })?.code}`;
    tally.set(label, (tally.get(label) ?? 0) + 1);
  }
  for (const [label, count] of tally) console.log(`  ${label.padEnd(24)} ${count}`);

  const event = (await api("GET", `/api/events/${eventId}`)).json.event as {
    activeRegistrations: number;
    capacity: number;
  };
  console.log(`\nAll ${ATTENDEES} responses in ${elapsedMs} ms.`);
  console.log(`Database: ${event.activeRegistrations} active registrations for capacity ${event.capacity}.`);

  if (event.activeRegistrations > event.capacity) {
    console.log("\nOVERBOOKED: capacity was exceeded.");
    process.exitCode = 1;
  } else {
    console.log("\nOK: capacity was not exceeded.");
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  console.error("Is the app running? Start it with `pnpm dev`.");
  process.exitCode = 1;
});

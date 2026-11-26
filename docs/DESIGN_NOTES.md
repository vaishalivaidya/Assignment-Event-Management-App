# Design notes

Short explanation of the data model, the key decisions, the assumptions and trade-offs, what is finished and what is not, and how AI tools were used.

## Architecture

One Next.js app with three layers. Each layer only calls the one below it.

```
Pages (server components) ─┐
Client components ── fetch ─┤──▶ API route handlers (app/api/*)
                            │      check session + role, parse input with Zod
                            ▼
                 Services (lib/services/*)   ◀── all business rules live here
                            │
                            ▼
                 Prisma + PostgreSQL         ◀── constraints back up the rules
```

- **Route handlers** are thin: guard → validate → call a service → JSON. One wrapper (`lib/http.ts`) turns expected errors (`AppError` with a code) into `{ error: { code, message, fields } }` with the right status, and anything unexpected into a generic 500.
- **Services** take the signed-in user (`Actor`) as an argument. Identity always comes from the session, never from the request body.
- **Pages** read through the same services, so the rules are identical whether data is shown or changed.

I chose one Next.js app over a separate React + Express pair because it is quicker to finish and easier to walk through. It is still a real HTTP API: everything the UI changes goes through `app/api/*`, and the tests and `pnpm race` call it directly.

## Data model

Four tables ([schema](../prisma/schema.prisma), [migrations](../prisma/migrations)):

| Table | Key columns | Rules enforced by the database |
| --- | --- | --- |
| `users` | `id`, `name`, `email`, `password_hash`, `role` (`ORGANIZER` / `ATTENDEE`) | unique email; `CHECK (email = lower(email))` |
| `events` | `organizer_id`, `title`, `description`, `starts_at`, `ends_at`, `timezone`, `venue`, `capacity`, `status` (`DRAFT` / `PUBLISHED` / `CANCELED`) | `CHECK (capacity > 0)`; `CHECK (ends_at IS NULL OR ends_at > starts_at)`; FK to users |
| `registrations` | `event_id`, `attendee_id`, `status` (`ACTIVE` / `CANCELED`), `created_at`, `canceled_at` | **partial unique index** `(event_id, attendee_id) WHERE status = 'ACTIVE'`; `canceled_at` set exactly when canceled |
| `event_images` | `event_id`, `is_cover`, `mime_type`, `size_bytes`, `data` (bytea), `created_at` | **partial unique index** `(event_id) WHERE is_cover` (one cover per event); type limited to JPEG/PNG/WebP; `size_bytes ≤ 2 MB` and equal to the stored bytes; deleted with its event |

Decisions:

- **Places left is computed, not stored**: `capacity − count(active registrations)`. A stored counter can drift from the real rows; a count can't. The row lock (below) keeps the count correct under concurrency.
- **Canceling is a status change, not a delete.** The organizer keeps a history, an attendee can register again after canceling (the unique index only covers `ACTIVE` rows), and the attendee dashboard can show "You canceled".
- **Time is stored as a UTC instant plus the event's IANA zone.** The form takes local wall-clock time and a zone; the server converts with `Intl` only (no date library), including daylight-saving edge cases, which are tested. Pages always show times in the event's own zone with the zone named, for example "6:30 pm GMT+5:30".
- Prisma can't express partial indexes or CHECK constraints, so they are **hand-written SQL in the migration**.
- **Images are stored in Postgres** so the project still runs with nothing but `docker compose up`. Uploads take the same event row lock as registrations, so 8 simultaneous gallery uploads still stop at 5 (tested). Files are identified by their first bytes, not their name or the browser's claimed type, and served with `X-Content-Type-Options: nosniff`, so a disguised HTML or SVG file can't be uploaded. Every upload gets a new id, so public images are cached as `immutable`; draft images are private to their organizer. List queries select image ids only, never the bytes. In production I would put the files in object storage (S3 or similar) behind a CDN and generate resized thumbnails; the database would keep only the metadata.

## Capacity and concurrency

**The problem:** "count the registrations, then insert if there is room" is two steps. Two requests can both count 9 of 10 and both insert, so the event ends up with 11.

**The solution** ([locks.ts](../lib/services/locks.ts), [registrations.ts](../lib/services/registrations.ts)): every registration is one transaction that starts by locking the event's row.

1. `SELECT id FROM events WHERE id = $1 FOR UPDATE`: any other transaction trying to lock the same event waits here.
2. Check the event: drafts → 404, canceled → `EVENT_NOT_OPEN`, started → `EVENT_STARTED`.
3. If the attendee already has an active registration → `ALREADY_REGISTERED`.
4. If `count(active) >= capacity` → `EVENT_FULL`.
5. Insert, commit. The lock is released and the next waiting request sees the new count.

Canceling a registration and editing capacity take **the same lock**, so a capacity cut and a registration can't slip past each other (there is a test for exactly that). Different events lock different rows, so they never block each other.

**Safety nets in the database:** the partial unique index rejects a duplicate active registration even if the app check were bypassed; that error (Postgres `23505`) is translated to `ALREADY_REGISTERED` and never shown raw. `CHECK (capacity > 0)` rejects bad capacity.

**Alternatives considered:**

| Approach | Why I didn't choose it |
| --- | --- |
| Count in app code, then insert | The race described above |
| Stored counter with `UPDATE events SET taken = taken + 1 WHERE taken < capacity` | Correct and fast, but the counter can drift from the rows and every cancel path has to keep it in step |
| `SERIALIZABLE` isolation with retry | Correct, but needs retry logic and is harder to explain and test |
| **Row lock on the event (chosen)** | Simple, correct, easy to read. The cost is that requests for one very popular event queue up; fine at this scale |

**Evidence:** with `FOR UPDATE` removed, 10 of 20 simultaneous attendees got the single place and both concurrency tests failed. With it, exactly 1 does. `pnpm race --n 50` over real HTTP gives 1 × 201 and 49 × `EVENT_FULL`. Transactions are allowed to wait up to 10 s for the lock, because Prisma's default of 5 s is too short under a burst.

## Authentication and access control

- Sign-up and login with email and password (bcrypt). The session is a signed JWT (HS256) in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production) that holds only the user id. **The role is re-read from the database on every request**, so a role change or deleted user takes effect at once.
- Every protected route calls `requireUser` or `requireRole` itself. Ownership is enforced in the query (`WHERE organizer_id = <me>`, `WHERE attendee_id = <me>`), and someone else's resource returns **404, not 403**, so ids can't be probed.
- State-changing requests are rejected when the `Origin` header is from another site (CSRF defence on top of `SameSite`).
- The UI hides buttons for the wrong role, but that is only convenience. The tests call the API directly to prove the backend enforces everything.

**Shortcuts, and how I would secure them in production:**

| Shortcut | Production approach |
| --- | --- |
| Anyone can sign up as an organizer | Organizers invited or approved by an admin |
| Home-made JWT cookie session | A maintained auth library or identity provider, with session revocation, refresh and SSO |
| No email verification, password reset or rate limiting | Add all three, plus account lockout and bot protection on sign-up and login |
| Demo password and seed accounts | Never seed production; the seed script refuses when `NODE_ENV=production` |
| `SESSION_SECRET` in a `.env` file | A secret manager, rotated regularly |
| Attendee emails visible to organizers | Fine for this brief; in production, add consent and data-retention rules |

## Validation and errors

- One set of Zod schemas ([lib/validation](../lib/validation)) validates every request on the server. Failures return 422 with a message for each field, and the forms show them next to the right input.
- Capacity rules: a positive whole number at most 100,000, and never below the current active registrations (checked inside the locked transaction).
- Status rules: `DRAFT → PUBLISHED → CANCELED` and `DRAFT → CANCELED`. Canceled is final. A published event can go back to draft only while nobody is registered, and an event that has started can't be published.
- Deleting: organizers can permanently delete their own events (with their images and registrations), except a published event that people are registered for, which must be canceled first so attendees see it's off. Deletes take the event row lock, so a registration racing a delete either gets in first (and the delete is refused) or finds no event (tested).
- Every data page has loading (skeleton), empty and error (retry) states, plus a friendly 404.

## Assumptions

- "Upcoming" means the start time is in the future. Once an event starts it leaves the public listing and registration closes.
- Attendees can cancel until the event starts.
- One account has one role; organizers can't register for events.
- Canceling an event keeps its registrations. Attendees see "Event canceled" on their dashboard.
- No waitlist: a full event says so, and a place reopens if someone cancels.
- Organizers may change time and venue after publishing. Nobody is notified, because email is out of scope.
- The listing shows all upcoming events without pagination (fine for demo data volumes).

## Trade-offs

- **Next.js for both UI and API**: less setup and one deployable, at the cost of a less visible frontend/backend split. The service layer keeps the split in the code.
- **Row lock over a counter or `SERIALIZABLE`**: clearer and easy to prove correct, at the cost of queuing on one very hot event.
- **Places left computed on read**: always correct, with one count per event in lists. Fine with the `(event_id, status)` index at this scale.
- **Server-rendered pages that refresh after each change**: places left always matches the database, at the cost of a round trip after every click.
- **No date library**: fewer dependencies; the `Intl`-based conversion is small and tested.

## Status

**Done:** every core requirement in the brief. Event create, edit, publish and cancel, with owner-only access and all the validation rules. Public listing and detail page with places left, plus loading, empty and error states. Registration and cancellation with duplicate prevention, capacity enforcement, closed/started/canceled handling and race safety. Organizer dashboard with counts and the attendee list, protected by ownership. Attendee dashboard separating upcoming from past and canceled. Extra beyond the brief: a cover image and up to 5 gallery photos per event, deleting events, and a dark theme. There are 80 automated tests, a manual race script, and the UI was checked in the browser at desktop and phone widths.

**Not done:**

- Browser end-to-end tests (Playwright). UI flows were checked by hand instead.
- Deployment (optional in the brief).
- Email notifications, waitlist, pagination and search on the listing.

**With more time, I would:**

1. Add Playwright end-to-end tests for the main journeys, with accessibility checks.
2. Add a waitlist that offers a freed place to the next person automatically.
3. Notify attendees by email when an event changes or is canceled.
4. Add rate limiting on login, sign-up and registration.
5. Add search, filters and pagination to the listing.
6. Run CI on every push (typecheck, lint, tests against a Postgres service, build).
7. Move images to object storage with resized thumbnails, and let organizers reorder the gallery.

## AI usage

I built this with **Claude Code** (Anthropic's coding assistant). How the work was split:

- **My decisions:** I asked for a written build plan before any code, then approved each of the six phases before it started. I chose the extras beyond the brief: a dark theme, a cover image plus a 5-photo gallery (rather than a single image), and deleting events with a "cancel first if people are registered" rule. I approved every push to GitHub and the one reset of my local database.
- **What Claude Code did:** proposed the stack and data model, wrote the schema, services, API routes, UI, tests and these docs, and ran typecheck, lint, the test suite and the build at the end of every phase.
- **My own testing:** I ran the app locally, created a real event ("Holi Festival Celebration 2027") with my own poster, and reported the problems I hit: a server error after the images feature was added, and posters being cropped on the cards and banner. Both were fixed (the first by making the dev database client refresh after a schema change, the second by showing covers uncropped).
- **Verification:** the concurrency tests were checked against a deliberately broken version (the lock removed: 10 of 20 attendees got the single place), and the UI was clicked through in a browser at desktop and phone widths. This caught several bugs that were fixed: Next.js build-time errors being swallowed by the error wrapper, daylight-saving times shifting the wrong way, the time zone dropdown showing UTC for "Asia/Kolkata" events, and two fresh-clone setup failures.
- **Data:** no confidential information or real credentials were shared with the tool. All accounts and data are fake demo values.

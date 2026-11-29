# Gather: event management app

Organizers create and manage events (with a cover image and a small photo gallery); attendees discover them and register. Built for the Appening full-stack assignment.

The interesting part is the **capacity guarantee**: when many people try to take the last place at the same moment, exactly one gets it. See [Capacity and concurrency](#capacity-and-concurrency) and [docs/DESIGN_NOTES.md](docs/DESIGN_NOTES.md).

| Public listing | Event page (last place just taken) |
| --- | --- |
| ![Upcoming events](docs/screenshots/events.jpg) | ![Event detail after registering](docs/screenshots/event-registered.jpg) |
| **Organizer dashboard** | **Attendee list** |
| ![Organizer dashboard](docs/screenshots/organizer-dashboard.jpg) | ![Attendee list](docs/screenshots/attendees.jpg) |

## Stack

- **Next.js 16** (App Router, React 19, TypeScript) for the UI and the API (route handlers under `app/api`)
- **PostgreSQL 16** in Docker, accessed with **Prisma 7** (`pg` driver adapter)
- **Zod** for validation, **jose** for signed session cookies, **bcryptjs** for passwords
- **Tailwind CSS 4** for styling, **Vitest** for tests

## Prerequisites

- Node.js 20.9 or newer (developed on Node 25)
- pnpm (the repo pins pnpm 11 in `package.json`; `corepack enable` sets it up)
- Docker Desktop (for PostgreSQL)

## Setup and run

```bash
# 1. Create your local env file (the defaults work with docker compose)
cp .env.example .env          # PowerShell: Copy-Item .env.example .env

# 2. Install dependencies (also generates the Prisma client)
pnpm install

# 3. Start PostgreSQL (host port 5433, so it won't clash with a local Postgres on 5432)
docker compose up -d

# 4. Create the tables and load demo data
pnpm db:migrate
pnpm db:seed

# 5. Start the app
pnpm dev
```

Open http://localhost:3000.

`pnpm db:seed` wipes and recreates the demo data, so you can run it any time to reset. Seeded events are scheduled relative to today, so they always stay upcoming.

## Environment variables

All are in [.env.example](.env.example). None of the values in it are real secrets.

| Variable | Used for | Default in `.env.example` |
| --- | --- | --- |
| `DATABASE_URL` | Dev database | `postgresql://events:events_local_only@localhost:5433/events` |
| `TEST_DATABASE_URL` | Automated tests (wiped on every run; its name must contain `test`) | `...@localhost:5433/events_test` |
| `SESSION_SECRET` | Signing session cookies (HS256), at least 32 characters | a placeholder; generate your own with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |

The test database is created automatically by `docker/init-test-db.sql` the first time the container starts.

## Seeded accounts

Password for every account: `Password123!` (demo only).

| Email | Role | Notes |
| --- | --- | --- |
| `organizer1@demo.test` | Organizer | Owns most events |
| `organizer2@demo.test` | Organizer | Use to check that one organizer can't see another's attendees |
| `attendee1@demo.test` | Attendee | Registered for several events |
| `attendee2@demo.test` | Attendee | |
| `attendee3@demo.test` | Attendee | Has a canceled registration |

Seeded events cover every case: plenty of room, one place left, full, a different time zone (London), draft, canceled, and already started. Every event has a cover photo and the React meetup has a three-photo gallery (files in `prisma/demo-images/`, see [Photo credits](#photo-credits)). You can also sign up new accounts at `/signup`.

## Tests

```bash
pnpm test            # 80 tests: unit + integration (real Postgres) + route-level
pnpm typecheck
pnpm lint
pnpm build
```

Tests run against `TEST_DATABASE_URL`, never the dev database. They need the Docker database running.

What they cover:

| Area | Examples |
| --- | --- |
| Concurrency | 20 attendees race for 1 place: exactly 1 wins. 30 race for 5: exactly 5 win. The same attendee sends 10 requests at once: 1 registration. Cancels interleaved with registrations. Capacity cut during a rush. |
| Duplicates | Second registration refused; re-register after cancel allowed; the database index blocks duplicates even if the app check is bypassed |
| Images | A new cover replaces the old one; 8 simultaneous gallery uploads stop at 5; files are checked by their bytes, not their name; over 2 MB refused; another organizer gets 404; draft images hidden from the public |
| Capacity | Cancel releases a place; capacity can't go below active registrations; DB `CHECK (capacity > 0)` |
| Ownership and roles | Another organizer gets 404 for your attendee list and edits; an attendee can't cancel someone else's registration; wrong role → 403; no session or forged cookie → 401; `organizerId` in the body is ignored |
| Validation and time zones | Field errors, end before start, unknown zone; IST, London summer/winter, DST gaps |

Test files: [tests/integration/registrations.test.ts](tests/integration/registrations.test.ts), [tests/integration/events.test.ts](tests/integration/events.test.ts), [tests/integration/api.test.ts](tests/integration/api.test.ts), [tests/unit](tests/unit).

### Reproducing the race by hand

With the app running (`pnpm dev`), in a second terminal:

```bash
pnpm race --n 50 --capacity 1
# add --url http://localhost:3001 if the app runs on another port
```

This signs up a fresh organizer and 50 attendees over HTTP, creates a published event with 1 place, fires all 50 registration requests at once, and prints the result:

```
  409 EVENT_FULL           49
  201 registered           1
Database: 1 active registrations for capacity 1.
OK: capacity was not exceeded.
```

It exits with code 1 if the event is ever overbooked. (Race-test users and events stay in the dev database; `pnpm db:seed` clears them.)

## Capacity and concurrency

Every registration runs in one transaction that first locks the event's row with `SELECT ... FOR UPDATE`. Requests for the same event therefore run one at a time; each one counts active registrations after the previous one has committed, so the count can't go stale. Canceling and lowering capacity take the same lock. A partial unique index (`UNIQUE (event_id, attendee_id) WHERE status = 'ACTIVE'`) backs up the duplicate check in the database.

To check the tests really catch the bug, I removed `FOR UPDATE` and re-ran them: 10 of 20 attendees got the single place and both concurrency tests failed. With the lock back, exactly 1 does.

Code: [lib/services/locks.ts](lib/services/locks.ts), [lib/services/registrations.ts](lib/services/registrations.ts). Full reasoning and the alternatives considered: [docs/DESIGN_NOTES.md](docs/DESIGN_NOTES.md#capacity-and-concurrency).

## Project layout

```
app/                  pages, plus API route handlers in app/api/*
components/ui/        small UI primitives (button, alert, fields, skeletons)
components/<feature>/ feature components (events, auth, registrations)
lib/services/         business rules: events, registrations, auth, row lock
lib/auth/             session cookie and requireUser / requireRole guards
lib/validation/       Zod schemas shared by the API and the forms
lib/                  errors, HTTP wrapper, time zones, formatting, db client
prisma/               schema, migrations (with hand-written constraints), seed
tests/                unit and integration tests, helpers
scripts/race.ts       manual concurrency check over HTTP
```

Route handlers stay thin: check the session, parse input with Zod, call a service, return JSON. Pages (server components) call the same services directly for reads, and client components call the API for changes.

## API

All endpoints return JSON. Errors use one shape: `{ "error": { "code": "EVENT_FULL", "message": "Sorry, this event is full.", "fields"?: {...} } }`.

| Method and path | Who | Purpose |
| --- | --- | --- |
| `POST /api/auth/signup`, `/login`, `/logout` | Anyone | Session cookie in and out |
| `GET /api/events` | Anyone | Published, upcoming events |
| `GET /api/events/:id` | Anyone (drafts: owner only) | One event with places left |
| `POST /api/events` | Organizer | Create (draft or published) |
| `PATCH /api/events/:id` | Owner | Edit fields or status |
| `DELETE /api/events/:id` | Owner | Delete permanently, with its images and registrations; a published event with registrations must be canceled first |
| `GET /api/events/:id/attendees` | Owner | Attendee list |
| `POST /api/events/:id/images` | Owner | Upload a cover (replaces the old one) or a gallery photo; multipart `file` + `kind` (`cover` / `gallery`); JPG, PNG or WebP, up to 2 MB, gallery up to 5 |
| `DELETE /api/events/:id/images/:imageId` | Owner | Remove an image |
| `GET /api/images/:imageId` | Anyone (draft images: owner only) | Image bytes, cached for good once public |
| `POST /api/events/:id/registrations` | Attendee | Register |
| `DELETE /api/registrations/:id` | Owner of the registration | Cancel |
| `GET /api/organizer/events` | Organizer | Dashboard data |
| `GET /api/me/registrations` | Attendee | My registrations |

## More

- [docs/DESIGN_NOTES.md](docs/DESIGN_NOTES.md): data model, key decisions, assumptions, trade-offs, what's finished and what isn't, and how AI tools were used
- [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md): outline of the demo video

## Photo credits

Demo photos in `prisma/demo-images/` are from [Unsplash](https://unsplash.com) under the [Unsplash License](https://unsplash.com/license):

| File | Photo |
| --- | --- |
| `react-cover.jpg` | [Crowd at a conference](https://unsplash.com/photos/crowd-of-people-sitting-on-chairs-inside-room-F2KRf_QfCqw) by [@headwayio](https://unsplash.com/@headwayio) |
| `react-gallery-1.jpg` | [Speaker on stage](https://unsplash.com/photos/speaker-on-stage-addressing-large-audience-6vAjp0pscX0) by [@apellaes](https://unsplash.com/@apellaes) |
| `react-gallery-2.jpg` | [People using laptops](https://unsplash.com/photos/people-sitting-and-using-laptops-XZkk5xT8Xrk) by [@productschool](https://unsplash.com/@productschool) |
| `react-gallery-3.jpg` | [People inside a conference](https://unsplash.com/photos/people-inside-conference-cuKJre3nyYc) by [@jakobdalbjorn](https://unsplash.com/@jakobdalbjorn) |
| `postgres-workshop.jpg` | [People coding at monitors](https://unsplash.com/photos/people-coding-at-monitors-in-workspace-Im_cQ6hQo10) by [@sigmund](https://unsplash.com/@sigmund) |
| `founders-breakfast.jpg` | [Bread with coffee and drinks](https://unsplash.com/photos/assorted-bread-with-coffee-and-drinks-pDC7vQrW-EM) by [@johnnyhammer](https://unsplash.com/@johnnyhammer) |
| `typescript-london.jpg` | [London skyline](https://unsplash.com/photos/aerial-photography-of-london-skyline-during-daytime-Oja2ty_9ZLM) by [@bendavisual](https://unsplash.com/@bendavisual) |
| `design-systems-day.jpg` | [Sticky notes on a board](https://unsplash.com/photos/colorful-sticky-notes-pinned-to-board-ETRPjvb0KM0) by [@patrickperkins](https://unsplash.com/@patrickperkins) |
| `cloud-cost-clinic.jpg` | [Server room aisle](https://unsplash.com/photos/server-room-aisle-with-metal-equipment-racks-lVZjvw-u9V8) by [@ismailenesayhan](https://unsplash.com/@ismailenesayhan) |
| `code-review.jpg` | [Code on a MacBook Pro](https://unsplash.com/photos/turned-on-macbook-pro-wit-programming-codes-display-f77Bh3inUpE) by [@clark_fransa](https://unsplash.com/@clark_fransa) |

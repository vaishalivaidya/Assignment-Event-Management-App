# Demo video script (about 5 minutes)

**Before recording:** `docker compose up -d`, `pnpm db:seed`, then `pnpm dev`. Open two browser windows (one normal, one private) and a terminal. Keep [lib/services/registrations.ts](../lib/services/registrations.ts) open in the editor.

| Time | Show | Say (in your own words) |
| --- | --- | --- |
| 0:00 | Home page, logged out | "This is Gather, an event app with organizers and attendees. Built with Next.js, PostgreSQL and Prisma. The public listing only shows published events that haven't started." |
| 0:20 | Click an event | "The event page shows the schedule in the event's own time zone, the venue, and how many places are left." |
| 0:35 | Window 1: log in as `organizer1@demo.test` → Create event: capacity **2**, publish | "Organizers create events as drafts or publish directly. Validation runs on the server; here is what happens with an empty form." (Submit once empty to show the field errors.) |
| 1:15 | Window 1: Dashboard | "The dashboard shows status, capacity, registrations and places left for each of my events." |
| 1:30 | Window 2 (private): log in as `attendee1@demo.test`, register for the new event. Then log out, log in as `attendee2`, register | "Attendees register in one click. Now 2 of 2 places are taken." |
| 2:00 | Still in window 2: log in as `attendee3`, open the event | "The event is full, so registration is closed. The backend refuses it too, not only the button." |
| 2:15 | Log in as `attendee1` → My registrations → Cancel → confirm. Then `attendee3` registers | "Canceling releases the place, and someone else can take it." |
| 2:40 | Window 1: the event's Edit page, set capacity to 1, save | "Capacity can't be reduced below the number of active registrations." |
| 2:55 | Window 1: Attendees page. Then log in as `organizer2` and paste the same URL | "Organizers see name, email and registration time. Another organizer gets 'not found', because ownership is checked in the database query, not just hidden in the UI." |
| 3:25 | Editor: `registerForEvent` in registrations.ts and `lockEventRow` in locks.ts | "The capacity rule: each registration runs in a transaction that first locks the event row with SELECT ... FOR UPDATE. Requests for the same event go one at a time, so each one counts after the previous one committed. A partial unique index blocks duplicate active registrations at the database level too." |
| 4:10 | Terminal: `pnpm race --n 50 --capacity 1` | "Here are 50 real HTTP requests for 1 place, all at once. Exactly 1 succeeds and 49 get 'event full'. When I removed the lock, 10 people got the single place, which is how I know the tests catch the bug." |
| 4:35 | Terminal: `pnpm test` | "60 automated tests run against a real Postgres database: concurrency, duplicates, capacity, ownership, roles and validation." |
| 4:55 | README / DESIGN_NOTES on GitHub | "Setup steps, seeded accounts, trade-offs, and what I would do next are in the README and design notes. Thanks for watching." |

**Tips:** record at 1280×800 or larger. Run `pnpm db:seed` right before recording so the data is clean. If something goes wrong on camera, explain what you expected; that also shows you understand the code.

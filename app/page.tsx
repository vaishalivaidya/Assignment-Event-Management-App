import { connection } from "next/server";
import { EventCard } from "@/components/events/event-card";
import { EmptyState } from "@/components/ui/states";
import { pluralize } from "@/lib/format";
import { listPublicEvents } from "@/lib/services/events";

export default async function EventsPage() {
  await connection(); // always render at request time: places left change constantly
  const events = await listPublicEvents();

  return (
    <>
      <section className="pt-6 pb-10 text-center sm:pt-10 sm:pb-14">
        <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-medium text-brand-soft">
          <span aria-hidden="true" className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
          {pluralize(events.length, "upcoming event")}
        </p>
        <h1 className="mx-auto mt-5 max-w-2xl text-4xl font-bold tracking-tight text-balance text-ink sm:text-5xl">
          Find your next{" "}
          <span className="bg-linear-to-r from-brand-soft via-fuchsia-300 to-sky-300 bg-clip-text text-transparent">
            great event
          </span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base text-ink-muted">
          Meetups, workshops and talks. See how many places are left and grab yours in one click.
        </p>
      </section>

      <h2 className="mb-4 text-lg font-semibold text-ink">Upcoming events</h2>
      {events.length === 0 ? (
        <EmptyState title="No upcoming events yet">
          New events appear here as soon as organizers publish them. Check back soon.
        </EmptyState>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </ul>
      )}
    </>
  );
}

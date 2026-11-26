import { connection } from "next/server";
import { EventCard } from "@/components/events/event-card";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { listPublicEvents } from "@/lib/services/events";

export default async function EventsPage() {
  await connection(); // always render at request time: places left change constantly
  const events = await listPublicEvents();

  return (
    <>
      <PageHeader title="Upcoming events" description="Find something to go to and grab a place." />
      {events.length === 0 ? (
        <EmptyState title="No upcoming events yet">
          New events appear here as soon as organizers publish them. Check back soon.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </ul>
      )}
    </>
  );
}

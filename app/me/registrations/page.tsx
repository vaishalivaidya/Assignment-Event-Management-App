import type { Metadata } from "next";
import Link from "next/link";
import { CancelRegistrationButton } from "@/components/registrations/cancel-registration-button";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { formatDateTime, formatEventSchedule } from "@/lib/format";
import { requirePageRole } from "@/lib/page-helpers";
import { listMyRegistrations } from "@/lib/services/registrations";

export const metadata: Metadata = { title: "My registrations" };

type Registration = Awaited<ReturnType<typeof listMyRegistrations>>[number];

function pastLabel(registration: Registration): { tone: "red" | "slate"; text: string } {
  if (registration.status === "CANCELED") return { tone: "slate", text: "You canceled" };
  if (registration.event.status === "CANCELED") return { tone: "red", text: "Event canceled" };
  return { tone: "slate", text: "Past event" };
}

export default async function MyRegistrationsPage() {
  const actor = await requirePageRole("ATTENDEE", "/me/registrations");
  const registrations = await listMyRegistrations(actor);
  const upcoming = registrations.filter((r) => r.isUpcoming);
  const past = registrations.filter((r) => !r.isUpcoming).reverse(); // most recent first

  return (
    <>
      <PageHeader title="My registrations" description="Events you're going to, and ones you've been to or canceled." />

      <section aria-labelledby="upcoming-heading">
        <h2 id="upcoming-heading" className="mb-3 text-lg font-semibold text-slate-900">
          Upcoming ({upcoming.length})
        </h2>
        {upcoming.length === 0 ? (
          <EmptyState title="You're not registered for any upcoming events" action={<LinkButton href="/">Browse events</LinkButton>}>
            When you register for an event it shows up here.
          </EmptyState>
        ) : (
          <ul className="space-y-3">
            {upcoming.map((registration) => (
              <li
                key={registration.id}
                className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div>
                  <h3 className="font-semibold text-slate-900">
                    <Link href={`/events/${registration.event.id}`} className="hover:underline">
                      {registration.event.title}
                    </Link>
                  </h3>
                  <p className="mt-1 text-sm text-slate-700">
                    {formatEventSchedule(registration.event.startsAt, registration.event.endsAt, registration.event.timezone)}
                  </p>
                  <p className="text-sm text-slate-500">{registration.event.venue}</p>
                  <p className="mt-2 text-xs text-slate-500">
                    Registered {formatDateTime(registration.registeredAt, registration.event.timezone)}
                  </p>
                </div>
                <div className="shrink-0">
                  <CancelRegistrationButton registrationId={registration.id} eventTitle={registration.event.title} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 && (
        <section aria-labelledby="past-heading" className="mt-10">
          <h2 id="past-heading" className="mb-3 text-lg font-semibold text-slate-900">
            Past and canceled ({past.length})
          </h2>
          <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {past.map((registration) => {
              const label = pastLabel(registration);
              return (
                <li key={registration.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-slate-500">
                  <div>
                    <p className="font-medium text-slate-600">{registration.event.title}</p>
                    <p className="text-sm">
                      {formatEventSchedule(registration.event.startsAt, registration.event.endsAt, registration.event.timezone)}
                    </p>
                  </div>
                  <Badge tone={label.tone}>{label.text}</Badge>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

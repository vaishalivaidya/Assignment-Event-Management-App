import type { Metadata } from "next";
import { EventForm } from "@/components/events/event-form";
import { PageHeader } from "@/components/ui/states";
import { requirePageRole } from "@/lib/page-helpers";
import { listTimeZones } from "@/lib/time-zones";

export const metadata: Metadata = { title: "Create event" };

export default async function NewEventPage() {
  await requirePageRole("ORGANIZER", "/organizer/events/new");
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Create event" description="Save it as a draft to finish later, or publish it straight away." />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <EventForm mode="create" timeZones={listTimeZones()} />
      </div>
    </div>
  );
}

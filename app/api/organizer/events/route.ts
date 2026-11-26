import { requireRole } from "@/lib/auth/guards";
import { route } from "@/lib/http";
import { listOrganizerEvents } from "@/lib/services/events";

/** Organizer dashboard data: my events with capacity, active registrations and places left. */
export const GET = route(async (request) => {
  const actor = await requireRole(request, "ORGANIZER");
  return Response.json({ events: await listOrganizerEvents(actor) });
});

import { requireRole } from "@/lib/auth/guards";
import { route } from "@/lib/http";
import { listAttendees } from "@/lib/services/events";
import { parseId } from "@/lib/validation";

/** Owner only. Another organizer gets 404, as if the event did not exist. */
export const GET = route(async (request, { params }: RouteContext<"/api/events/[id]/attendees">) => {
  const actor = await requireRole(request, "ORGANIZER");
  const eventId = parseId((await params).id, "Event");
  return Response.json(await listAttendees(actor, eventId));
});

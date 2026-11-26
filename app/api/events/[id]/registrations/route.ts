import { requireRole } from "@/lib/auth/guards";
import { route } from "@/lib/http";
import { registerForEvent } from "@/lib/services/registrations";
import { parseId } from "@/lib/validation";

/** Attendee only: register the signed-in attendee. No body; who registers comes from the session. */
export const POST = route(async (request, { params }: RouteContext<"/api/events/[id]/registrations">) => {
  const actor = await requireRole(request, "ATTENDEE");
  const eventId = parseId((await params).id, "Event");
  return Response.json({ registration: await registerForEvent(actor, eventId) }, { status: 201 });
});

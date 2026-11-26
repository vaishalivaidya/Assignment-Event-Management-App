import { requireRole } from "@/lib/auth/guards";
import { route } from "@/lib/http";
import { cancelRegistration } from "@/lib/services/registrations";
import { parseId } from "@/lib/validation";

/** Attendee only: cancel one of my registrations, releasing the place. */
export const DELETE = route(async (request, { params }: RouteContext<"/api/registrations/[id]">) => {
  const actor = await requireRole(request, "ATTENDEE");
  const registrationId = parseId((await params).id, "Registration");
  return Response.json({ registration: await cancelRegistration(actor, registrationId) });
});

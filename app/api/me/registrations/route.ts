import { requireRole } from "@/lib/auth/guards";
import { route } from "@/lib/http";
import { listMyRegistrations } from "@/lib/services/registrations";

/** Attendee dashboard data: my registrations with event details. */
export const GET = route(async (request) => {
  const actor = await requireRole(request, "ATTENDEE");
  return Response.json({ registrations: await listMyRegistrations(actor) });
});

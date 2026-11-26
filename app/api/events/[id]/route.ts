import { getActor, requireRole } from "@/lib/auth/guards";
import { readJson, route } from "@/lib/http";
import { deleteEvent, getEventForViewer, updateEvent } from "@/lib/services/events";
import { parseId, parseOrThrow } from "@/lib/validation";
import { updateEventSchema } from "@/lib/validation/events";

/** Public for published events; drafts only for their organizer. */
export const GET = route(async (request, { params }: RouteContext<"/api/events/[id]">) => {
  const eventId = parseId((await params).id, "Event");
  const viewer = await getActor(request);
  return Response.json(await getEventForViewer(viewer, eventId));
});

/** Owner only: edit fields and/or change status (publish, cancel, back to draft). */
export const PATCH = route(async (request, { params }: RouteContext<"/api/events/[id]">) => {
  const actor = await requireRole(request, "ORGANIZER");
  const eventId = parseId((await params).id, "Event");
  const input = parseOrThrow(updateEventSchema, await readJson(request));
  return Response.json({ event: await updateEvent(actor, eventId, input) });
});

/** Owner only: permanently delete the event (published events with registrations must be canceled first). */
export const DELETE = route(async (request, { params }: RouteContext<"/api/events/[id]">) => {
  const actor = await requireRole(request, "ORGANIZER");
  const eventId = parseId((await params).id, "Event");
  return Response.json({ event: await deleteEvent(actor, eventId) });
});

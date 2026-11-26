import { requireRole } from "@/lib/auth/guards";
import { readJson, route } from "@/lib/http";
import { createEvent, listPublicEvents } from "@/lib/services/events";
import { parseOrThrow } from "@/lib/validation";
import { createEventSchema } from "@/lib/validation/events";

/** Public: published events that have not started yet. */
export const GET = route(async () => {
  return Response.json({ events: await listPublicEvents() });
});

/** Organizer only: create an event owned by the signed-in organizer. */
export const POST = route(async (request) => {
  const actor = await requireRole(request, "ORGANIZER");
  const input = parseOrThrow(createEventSchema, await readJson(request));
  return Response.json({ event: await createEvent(actor, input) }, { status: 201 });
});

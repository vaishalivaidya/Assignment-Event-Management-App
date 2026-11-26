import { requireRole } from "@/lib/auth/guards";
import { route } from "@/lib/http";
import { deleteEventImage } from "@/lib/services/images";
import { parseId } from "@/lib/validation";

/** Owner only: remove a cover or gallery image. */
export const DELETE = route(async (request, { params }: RouteContext<"/api/events/[id]/images/[imageId]">) => {
  const actor = await requireRole(request, "ORGANIZER");
  const { id, imageId } = await params;
  const result = await deleteEventImage(actor, parseId(id, "Event"), parseId(imageId, "Image"));
  return Response.json({ image: result });
});

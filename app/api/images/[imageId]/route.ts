import { getActor } from "@/lib/auth/guards";
import { route } from "@/lib/http";
import { getImageForViewer } from "@/lib/services/images";
import { parseId } from "@/lib/validation";

/**
 * Serves an image's bytes. Each upload gets a new id, so public images can be
 * cached forever; draft images are private to their organizer.
 */
export const GET = route(async (request, { params }: RouteContext<"/api/images/[imageId]">) => {
  const imageId = parseId((await params).imageId, "Image");
  const image = await getImageForViewer(await getActor(request), imageId);
  return new Response(new Uint8Array(image.data), {
    headers: {
      "Content-Type": image.mimeType,
      "Cache-Control": image.isPublic ? "public, max-age=31536000, immutable" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});

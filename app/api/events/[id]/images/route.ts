import { z } from "zod";
import { requireRole } from "@/lib/auth/guards";
import { AppError } from "@/lib/errors";
import { route } from "@/lib/http";
import { MAX_IMAGE_BYTES } from "@/lib/images";
import { uploadEventImage } from "@/lib/services/images";
import { parseId, parseOrThrow } from "@/lib/validation";

const kindSchema = z.object({ kind: z.enum(["cover", "gallery"], "Choose cover or gallery.") });

/** Owner only: upload a cover (replaces the old one) or a gallery photo. multipart/form-data: file, kind. */
export const POST = route(async (request, { params }: RouteContext<"/api/events/[id]/images">) => {
  const actor = await requireRole(request, "ORGANIZER");
  const eventId = parseId((await params).id, "Event");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new AppError("VALIDATION_ERROR", "Send the image as multipart form data.");
  }
  const { kind } = parseOrThrow(kindSchema, { kind: form.get("kind") });
  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new AppError("VALIDATION_ERROR", "Choose an image to upload.", { file: ["Choose an image to upload."] });
  }
  // Refuse oversized files before reading them into memory.
  if (file.size > MAX_IMAGE_BYTES) {
    throw new AppError("VALIDATION_ERROR", "Image must be 2 MB or smaller.", { file: ["Image must be 2 MB or smaller."] });
  }

  const image = await uploadEventImage(actor, eventId, kind, new Uint8Array(await file.arrayBuffer()));
  return Response.json({ image }, { status: 201 });
});

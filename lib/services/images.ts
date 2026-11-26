// Event images: one cover and up to MAX_GALLERY_IMAGES gallery photos per event.
// Uploads and deletes take the event row lock (same as registrations), so two
// simultaneous uploads can't push the gallery past its limit.
import { prisma } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import type { Actor } from "@/lib/auth/guards";
import { detectImageType, MAX_GALLERY_IMAGES, MAX_IMAGE_BYTES } from "@/lib/images";
import { lockEventRow } from "./locks";

export type ImageKind = "cover" | "gallery";

function fileError(message: string): AppError {
  return new AppError("VALIDATION_ERROR", message, { file: [message] });
}

export async function uploadEventImage(
  actor: Actor,
  eventId: string,
  kind: ImageKind,
  bytes: Uint8Array<ArrayBuffer>,
) {
  if (bytes.byteLength === 0) throw fileError("Choose an image to upload.");
  if (bytes.byteLength > MAX_IMAGE_BYTES) throw fileError("Image must be 2 MB or smaller.");
  const mimeType = detectImageType(bytes);
  if (!mimeType) throw fileError("Use a JPG, PNG or WebP image.");

  return prisma.$transaction(async (tx) => {
    // Scoped to the owner: someone else's event behaves like a missing one.
    if (!(await lockEventRow(tx, eventId, actor.id))) throw notFound("Event");
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId }, select: { status: true } });
    if (event.status === "CANCELED") throw new AppError("EVENT_CANCELED", "Canceled events can't be changed.");

    const isCover = kind === "cover";
    if (isCover) {
      // Replacing the cover: the old one goes, so there is never more than one.
      await tx.eventImage.deleteMany({ where: { eventId, isCover: true } });
    } else {
      const galleryCount = await tx.eventImage.count({ where: { eventId, isCover: false } });
      if (galleryCount >= MAX_GALLERY_IMAGES) {
        throw new AppError("GALLERY_FULL", `The gallery already has ${MAX_GALLERY_IMAGES} photos. Remove one first.`);
      }
    }

    const image = await tx.eventImage.create({
      data: { eventId, isCover, mimeType, sizeBytes: bytes.byteLength, data: bytes },
      select: { id: true, isCover: true },
    });
    return image;
  });
}

export async function deleteEventImage(actor: Actor, eventId: string, imageId: string) {
  return prisma.$transaction(async (tx) => {
    if (!(await lockEventRow(tx, eventId, actor.id))) throw notFound("Event");
    const { count } = await tx.eventImage.deleteMany({ where: { id: imageId, eventId } });
    if (count === 0) throw notFound("Image");
    return { id: imageId };
  });
}

/**
 * An image's bytes, if the viewer may see its event: published and canceled
 * events are public; draft images are visible to their organizer only.
 */
export async function getImageForViewer(viewer: Actor | null, imageId: string) {
  const image = await prisma.eventImage.findUnique({
    where: { id: imageId },
    select: { data: true, mimeType: true, event: { select: { status: true, organizerId: true } } },
  });
  if (!image) throw notFound("Image");
  const isPublic = image.event.status !== "DRAFT";
  if (!isPublic && viewer?.id !== image.event.organizerId) throw notFound("Image");
  return { data: image.data, mimeType: image.mimeType, isPublic };
}

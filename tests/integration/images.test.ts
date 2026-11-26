// Event images against a real Postgres database: ownership, validation,
// the one-cover rule, the gallery limit under concurrency, and visibility.
import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { POST as uploadRoute } from "@/app/api/events/[id]/images/route";
import { GET as imageRoute } from "@/app/api/images/[imageId]/route";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { MAX_GALLERY_IMAGES, MAX_IMAGE_BYTES } from "@/lib/images";
import { getEventForViewer } from "@/lib/services/events";
import { deleteEventImage, getImageForViewer, uploadEventImage } from "@/lib/services/images";
import type { Actor } from "@/lib/auth/guards";
import { countBy, createEvent, createUser, outcome, resetDatabase } from "../helpers";

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

/** Bytes that start like a PNG. The app checks the signature; it does not decode pixels. */
const png = (size = 64) => {
  const data = new Uint8Array(size);
  data.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return data;
};

describe("uploading", () => {
  it("lets the owner set a cover, and a new cover replaces the old one", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner);

    const first = await uploadEventImage(owner, event.id, "cover", png());
    const second = await uploadEventImage(owner, event.id, "cover", png());

    const covers = await prisma.eventImage.findMany({ where: { eventId: event.id, isCover: true } });
    expect(covers.map((c) => c.id)).toEqual([second.id]);
    expect(covers[0]?.id).not.toBe(first.id);
    expect((await getEventForViewer(null, event.id)).event.coverImageId).toBe(second.id);
  });

  it(`allows at most ${MAX_GALLERY_IMAGES} gallery photos`, async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner);
    for (let i = 0; i < MAX_GALLERY_IMAGES; i++) await uploadEventImage(owner, event.id, "gallery", png());

    expect(await outcome(uploadEventImage(owner, event.id, "gallery", png()))).toBe("GALLERY_FULL");
    expect((await getEventForViewer(null, event.id)).event.galleryImageIds).toHaveLength(MAX_GALLERY_IMAGES);
  });

  it("keeps the gallery limit when many uploads arrive at once", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner);

    const results = await Promise.all(
      Array.from({ length: 8 }, () => outcome(uploadEventImage(owner, event.id, "gallery", png()))),
    );

    expect(countBy(results)).toEqual({ OK: MAX_GALLERY_IMAGES, GALLERY_FULL: 8 - MAX_GALLERY_IMAGES });
  });

  it("rejects files that are not JPG, PNG or WebP, and files over 2 MB", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner);

    expect(await outcome(uploadEventImage(owner, event.id, "cover", new TextEncoder().encode("<svg/>")))).toBe(
      "VALIDATION_ERROR",
    );
    expect(await outcome(uploadEventImage(owner, event.id, "cover", png(MAX_IMAGE_BYTES + 1)))).toBe("VALIDATION_ERROR");
    expect(await outcome(uploadEventImage(owner, event.id, "cover", png(MAX_IMAGE_BYTES)))).toBe("OK");
  });

  it("refuses images on canceled events", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner, { status: "CANCELED" });
    expect(await outcome(uploadEventImage(owner, event.id, "cover", png()))).toBe("EVENT_CANCELED");
  });

  it("enforces one cover per event in the database too", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner);
    const data = png();
    await prisma.eventImage.create({ data: { eventId: event.id, isCover: true, mimeType: "image/png", sizeBytes: data.length, data } });
    await expect(
      prisma.eventImage.create({ data: { eventId: event.id, isCover: true, mimeType: "image/png", sizeBytes: data.length, data } }),
    ).rejects.toThrow();
  });
});

describe("ownership", () => {
  it("stops another organizer uploading to or deleting from your event", async () => {
    const owner = await createUser("ORGANIZER");
    const intruder = await createUser("ORGANIZER");
    const event = await createEvent(owner);
    const image = await uploadEventImage(owner, event.id, "gallery", png());

    expect(await outcome(uploadEventImage(intruder, event.id, "cover", png()))).toBe("NOT_FOUND");
    expect(await outcome(deleteEventImage(intruder, event.id, image.id))).toBe("NOT_FOUND");
    expect(await prisma.eventImage.count({ where: { eventId: event.id } })).toBe(1);

    await deleteEventImage(owner, event.id, image.id);
    expect(await prisma.eventImage.count({ where: { eventId: event.id } })).toBe(0);
  });
});

describe("visibility", () => {
  it("serves published images to anyone but draft images only to their organizer", async () => {
    const owner = await createUser("ORGANIZER");
    const other = await createUser("ORGANIZER");
    const draft = await createEvent(owner, { status: "DRAFT" });
    const published = await createEvent(owner);
    const draftImage = await uploadEventImage(owner, draft.id, "cover", png());
    const publicImage = await uploadEventImage(owner, published.id, "cover", png());

    expect(await outcome(getImageForViewer(null, draftImage.id))).toBe("NOT_FOUND");
    expect(await outcome(getImageForViewer(other, draftImage.id))).toBe("NOT_FOUND");
    expect((await getImageForViewer(owner, draftImage.id)).isPublic).toBe(false);
    expect((await getImageForViewer(null, publicImage.id)).isPublic).toBe(true);
  });
});

describe("through the API", () => {
  async function multipart(actor: Actor | null, eventId: string, kind: string, file: Uint8Array<ArrayBuffer>) {
    const form = new FormData();
    form.set("kind", kind);
    form.set("file", new File([file], "photo.png", { type: "image/png" }));
    const headers = new Headers({ host: "localhost:3000" });
    if (actor) headers.set("cookie", `${SESSION_COOKIE}=${await createSessionToken(actor.id)}`);
    const request = new NextRequest(new URL(`/api/events/${eventId}/images`, "http://localhost:3000"), {
      method: "POST",
      headers,
      body: form,
    });
    return uploadRoute(request, { params: Promise.resolve({ id: eventId }) });
  }

  it("uploads a multipart image, then serves it with the right type and cache headers", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner);

    const res = await multipart(owner, event.id, "cover", png(128));
    expect(res.status).toBe(201);
    const { image } = (await res.json()) as { image: { id: string } };

    const served = await imageRoute(new NextRequest(new URL(`/api/images/${image.id}`, "http://localhost:3000")), {
      params: Promise.resolve({ imageId: image.id }),
    });
    expect(served.status).toBe(200);
    expect(served.headers.get("content-type")).toBe("image/png");
    expect(served.headers.get("cache-control")).toContain("immutable");
    expect(new Uint8Array(await served.arrayBuffer())).toHaveLength(128);
  });

  it("requires an organizer session", async () => {
    const owner = await createUser("ORGANIZER");
    const attendee = await createUser("ATTENDEE");
    const event = await createEvent(owner);

    expect((await multipart(null, event.id, "cover", png())).status).toBe(401);
    expect((await multipart(attendee, event.id, "cover", png())).status).toBe(403);
  });

  it("returns field errors for a bad kind or a non-image file", async () => {
    const owner = await createUser("ORGANIZER");
    const event = await createEvent(owner);

    expect((await multipart(owner, event.id, "banner", png())).status).toBe(422);
    const res = await multipart(owner, event.id, "cover", new TextEncoder().encode("not an image") as Uint8Array<ArrayBuffer>);
    expect(res.status).toBe(422);
    expect(((await res.json()) as { error: { fields: { file: string[] } } }).error.fields.file[0]).toBe(
      "Use a JPG, PNG or WebP image.",
    );
  });
});

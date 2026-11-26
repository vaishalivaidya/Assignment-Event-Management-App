"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type ChangeEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import { ACCEPTED_IMAGE_TYPES, imageUrl, MAX_GALLERY_IMAGES, MAX_IMAGE_BYTES } from "@/lib/images";
import { CoverImage } from "./cover-image";

type Props = { eventId: string; eventTitle: string; coverImageId: string | null; galleryImageIds: string[] };

const ACCEPT = ACCEPTED_IMAGE_TYPES.join(",");

/** Quick checks for instant feedback. The server checks again, including the file's real contents. */
function checkFile(file: File): string | null {
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) return "Use a JPG, PNG or WebP image.";
  if (file.size > MAX_IMAGE_BYTES) return "Image must be 2 MB or smaller.";
  return null;
}

/** Upload, replace and remove the cover image and gallery photos of an event. */
export function ImageManager({ eventId, eventTitle, coverImageId, galleryImageIds }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null); // "cover", "gallery" or an image id being removed
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const isGalleryFull = galleryImageIds.length >= MAX_GALLERY_IMAGES;

  async function upload(kind: "cover" | "gallery", event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // allow choosing the same file again
    if (!file) return;
    const problem = checkFile(file);
    if (problem) {
      setMessage({ tone: "error", text: problem });
      return;
    }
    const form = new FormData();
    form.set("kind", kind);
    form.set("file", file);
    setBusy(kind);
    setMessage(null);
    const result = await apiRequest("POST", `/api/events/${eventId}/images`, form);
    setBusy(null);
    if (!result.ok) {
      setMessage({ tone: "error", text: result.error.fields?.file?.[0] ?? result.error.message });
      return;
    }
    setMessage({ tone: "success", text: kind === "cover" ? "Cover image saved." : "Photo added to the gallery." });
    router.refresh();
  }

  async function remove(imageId: string, label: string) {
    setBusy(imageId);
    setMessage(null);
    const result = await apiRequest("DELETE", `/api/events/${eventId}/images/${imageId}`);
    setBusy(null);
    setMessage(result.ok ? { tone: "success", text: `${label} removed.` } : { tone: "error", text: result.error.message });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div aria-live="polite">{message && <Alert tone={message.tone}>{message.text}</Alert>}</div>

      <div>
        <h3 className="text-sm font-medium text-ink">Cover image</h3>
        <p className="mt-0.5 text-xs text-ink-subtle">Shown on the event card and as the banner. JPG, PNG or WebP, up to 2 MB.</p>
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="relative aspect-[2/1] w-full overflow-hidden rounded-xl border border-line bg-surface-2 sm:w-64">
            {coverImageId ? (
              <CoverImage imageId={coverImageId} alt={`Cover image for ${eventTitle}`} sizes="256px" />
            ) : (
              <span className="grid h-full place-items-center text-xs text-ink-subtle">No cover image yet</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <FileButton accept={ACCEPT} onChange={(e) => upload("cover", e)} isLoading={busy === "cover"} disabled={busy !== null}>
              {coverImageId ? "Replace cover" : "Upload cover"}
            </FileButton>
            {coverImageId && (
              <Button variant="danger" size="sm" onClick={() => remove(coverImageId, "Cover image")} isLoading={busy === coverImageId} disabled={busy !== null}>
                Remove
              </Button>
            )}
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-medium text-ink">Gallery</h3>
          <span className="text-xs text-ink-subtle">
            {galleryImageIds.length} of {MAX_GALLERY_IMAGES} photos
          </span>
        </div>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {galleryImageIds.map((id, index) => (
            <li key={id} className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-surface-2">
              <Image src={imageUrl(id)} alt={`Photo ${index + 1} of ${eventTitle}`} fill unoptimized sizes="200px" className="object-cover" />
              {/* Dark fade so the Remove button stays readable on bright photos. */}
              <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-black/70 to-transparent" />
              <div className="absolute inset-x-2 bottom-2 flex justify-end">
                <Button
                  variant="secondary"
                  size="sm"
                  className="backdrop-blur"
                  onClick={() => remove(id, "Photo")}
                  isLoading={busy === id}
                  disabled={busy !== null}
                  aria-label={`Remove photo ${index + 1}`}
                >
                  Remove
                </Button>
              </div>
            </li>
          ))}
          {!isGalleryFull && (
            <li className="aspect-[4/3]">
              <FileButton
                accept={ACCEPT}
                onChange={(e) => upload("gallery", e)}
                isLoading={busy === "gallery"}
                disabled={busy !== null}
                className="h-full w-full flex-col rounded-xl border border-dashed border-line-strong bg-transparent text-ink-muted hover:border-brand/50 hover:text-ink"
              >
                + Add photo
              </FileButton>
            </li>
          )}
        </ul>
        {isGalleryFull && <p className="mt-2 text-xs text-ink-subtle">The gallery is full. Remove a photo to add another.</p>}
      </div>
    </div>
  );
}

type FileButtonProps = {
  accept: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  isLoading: boolean;
  disabled: boolean;
  className?: string;
  children: React.ReactNode;
};

/** A real <input type="file"> styled as a button, so keyboard and screen readers work natively. */
function FileButton({ accept, onChange, isLoading, disabled, className, children }: FileButtonProps) {
  return (
    <label
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-line-strong bg-white/5 px-3 text-sm font-medium text-ink transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-soft hover:bg-white/10 has-disabled:cursor-not-allowed has-disabled:opacity-60 ${className ?? "h-8"}`}
    >
      <input type="file" accept={accept} onChange={onChange} disabled={disabled} className="sr-only" />
      {isLoading ? "Uploading…" : children}
    </label>
  );
}

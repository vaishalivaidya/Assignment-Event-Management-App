import Image from "next/image";
import { imageUrl } from "@/lib/images";

type Props = {
  imageId: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  /** Extra classes for the sharp image, e.g. a hover zoom. */
  imageClassName?: string;
};

/**
 * Shows the whole image, never cropped, so text on posters stays readable.
 * Whatever space the image doesn't fill is covered by a blurred, enlarged
 * copy of the same picture, which looks intentional at any aspect ratio.
 * Place inside a positioned box with a fixed aspect ratio.
 */
export function CoverImage({ imageId, alt, sizes, priority, imageClassName = "" }: Props) {
  const src = imageUrl(imageId);
  return (
    <>
      <Image
        src={src}
        alt=""
        aria-hidden="true"
        fill
        unoptimized
        sizes={sizes}
        priority={priority}
        className="scale-110 object-cover opacity-60 blur-2xl"
      />
      <Image
        src={src}
        alt={alt}
        fill
        unoptimized
        sizes={sizes}
        priority={priority}
        className={`object-contain ${imageClassName}`}
      />
    </>
  );
}

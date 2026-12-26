import { isPhotoUrl } from "@/lib/photos";
import { cn } from "./cn";

/**
 * A cover-cropped photo from the business's own storage (or the demo set). Anything that
 * isn't a trusted photo URL renders the fallback instead, so pages never load a stray host.
 * Plain <img>: owner uploads come at unknown sizes and the Blob store serves them directly.
 */
export function Photo({
  src,
  alt,
  className,
  imgClassName,
  priority = false,
  fallback = null,
}: {
  src: string | null | undefined;
  alt: string;
  /** Sizing/aspect on the frame, e.g. "aspect-[4/3] w-full". */
  className?: string;
  imgClassName?: string;
  /** Above the fold: load eagerly. */
  priority?: boolean;
  fallback?: React.ReactNode;
}) {
  if (!isPhotoUrl(src)) return fallback ? <>{fallback}</> : null;
  return (
    <span className={cn("block overflow-hidden bg-surface-muted", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- owner-uploaded or demo photo */}
      <img
        src={src}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        className={cn("size-full object-cover", imgClassName)}
      />
    </span>
  );
}

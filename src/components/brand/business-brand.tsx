import type { BrandMark } from "@/lib/brand-assets";
import { cn } from "@/components/ui";

// The business's own mark for headers: logo, else icon + name, else name (see brandMark).
// Uploaded images are plain <img>: they live on Vercel Blob at unknown sizes.

export function BusinessBrand({ mark, className }: { mark: BrandMark; className?: string }) {
  if (mark.kind === "logo") {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- admin-uploaded logo of unknown size
      <img
        src={mark.src}
        alt={mark.name}
        className={cn("h-10 w-auto max-w-[10.5rem] object-contain object-left sm:h-12 sm:max-w-[15rem]", className)}
      />
    );
  }
  return (
    <span className={cn("flex min-w-0 items-center gap-2.5", className)}>
      {mark.kind === "icon" && (
        // eslint-disable-next-line @next/next/no-img-element -- admin-uploaded icon
        <img src={mark.src} alt="" width={40} height={40} className="size-10 shrink-0 rounded-lg" />
      )}
      <span className="line-clamp-2 text-xl leading-tight font-bold tracking-tight">{mark.name}</span>
    </span>
  );
}

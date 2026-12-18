import { cn } from "./cn";

/**
 * Text set as split-flap tiles, like a station board: one tile per character, a gap for each
 * space. Screen readers get the plain text once; the tiles are decorative.
 * Use it sparingly, for things meant to be read at a glance (a time, a reference code).
 */
export function Flap({ text, className }: { text: string; className?: string }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-[0.3em] gap-y-1", className)}>
      <span className="sr-only">{text}</span>
      {words.map((word, w) => (
        <span key={w} aria-hidden="true" className="inline-flex gap-[0.08em]">
          {Array.from(word).map((char, c) =>
            char === ":" || char === "-" || char === "." ? (
              <span key={c} className="px-[0.02em] font-bold">
                {char}
              </span>
            ) : (
              <span key={c} className="flap">
                {char}
              </span>
            ),
          )}
        </span>
      ))}
    </span>
  );
}

import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export type BadgeTone = "neutral" | "brand" | "success" | "warning" | "danger" | "info";

const tones: Record<BadgeTone, string> = {
  neutral: "bg-surface-muted text-[#43566f]",
  brand: "bg-water text-brand-ink",
  success: "bg-success-soft text-success",
  warning: "bg-sun text-ink",
  danger: "bg-danger-soft text-danger",
  info: "bg-surface text-ink shadow-[inset_0_0_0_1.5px_var(--line-strong)]",
};

/** Status label. Color is never the only signal: the text always says the status. */
export function Badge({
  tone = "neutral",
  dot = false,
  className,
  children,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone; dot?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[0.9375rem] font-bold whitespace-nowrap",
        tones[tone],
        className,
      )}
      {...props}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

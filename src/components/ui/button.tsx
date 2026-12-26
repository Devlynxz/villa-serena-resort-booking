import type { ButtonHTMLAttributes } from "react";
import { cn } from "./cn";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-control font-bold leading-tight whitespace-nowrap " +
  "transition-colors disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-muted disabled:shadow-none aria-busy:cursor-progress";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-brand text-brand-contrast enabled:hover:bg-brand-hover [a&]:hover:bg-brand-hover",
  secondary: "bg-surface text-ink shadow-[inset_0_0_0_1.5px_var(--ink)] enabled:hover:bg-shallow [a&]:hover:bg-shallow",
  /** The quieter action on a card: outlined in the brand, filled on hover. */
  outline: "bg-surface text-brand-ink shadow-[inset_0_0_0_1.5px_var(--brand)] hover:bg-brand hover:text-brand-contrast",
  ghost: "text-ink hover:bg-shallow",
  danger: "bg-danger text-white hover:opacity-90",
};

// Every size meets the 44px touch target.
const sizes: Record<ButtonSize, string> = {
  sm: "min-h-11 px-4 py-2 text-base",
  md: "min-h-12 px-5 py-2 text-[1.0625rem]",
  lg: "min-h-[3.25rem] px-7 py-2 text-[1.0625rem]",
};

/** For links styled as buttons: `<Link className={buttonStyles()} …>`. */
export function buttonStyles({
  variant = "primary",
  size = "md",
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}): string {
  return cn(base, variants[variant], sizes[size], className);
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner, disables the button and announces the busy state. */
  loading?: boolean;
};

export function Button({
  variant,
  size,
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonStyles({ variant, size, className })}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn("size-4 animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

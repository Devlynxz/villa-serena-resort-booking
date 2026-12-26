import Image from "next/image";
import { cn } from "@/components/ui";

// The Reserva product brand, shown only as the optional "Powered by Reserva" line. Everything
// else on a deployment shows the business's own brand (see BusinessBrand).

const LOCKUP = {
  light: "/brand/reserva-lockup-horizontal.png",
  dark: "/brand/reserva-lockup-horizontal-white.png",
  width: 878,
  height: 260,
} as const;

/** The Reserva lockup at a fixed height (the width follows). Decorative unless `label` is given. */
export function ReservaLogo({ height, label, className, onDark = false }: { height: number; label?: string; className?: string; onDark?: boolean }) {
  const width = Math.round((LOCKUP.width / LOCKUP.height) * height);
  if (onDark) {
    return (
      <span className={cn("inline-flex shrink-0", className)}>
        <Image src={LOCKUP.dark} alt={label ?? ""} width={width} height={height} />
      </span>
    );
  }
  // The name sits on the wrapper: whichever copy the theme hides, it's announced once.
  return (
    <span role={label ? "img" : undefined} aria-label={label} className={cn("inline-flex shrink-0", className)}>
      <Image src={LOCKUP.light} alt="" width={width} height={height} className="dark:hidden" />
      <Image src={LOCKUP.dark} alt="" width={width} height={height} className="hidden dark:block" />
    </span>
  );
}

/** Made for the dark footer; pass `onDark={false}` on a page or card. */
export function PoweredByReserva({ className, onDark = true }: { className?: string; onDark?: boolean }) {
  return (
    <a
      href="https://github.com/Devlynxz/villa-serena-resort-booking"
      target="_blank"
      rel="noopener noreferrer"
      className={cn("inline-flex items-center gap-1.5 text-sm", onDark ? "text-leaf-muted hover:text-white" : "text-ink-muted hover:text-ink", className)}
    >
      Powered by
      <ReservaLogo height={20} label="Reserva" onDark={onDark} />
    </a>
  );
}

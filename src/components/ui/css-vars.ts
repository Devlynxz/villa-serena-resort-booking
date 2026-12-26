import type { CSSProperties } from "react";

/** CSS custom properties as a typed style: cssVars({ s: 0.2, e: 0.6 }) → --s / --e, read by globals.css. */
export function cssVars(vars: Record<string, string | number>): CSSProperties {
  return Object.fromEntries(Object.entries(vars).map(([k, v]) => [`--${k}`, v])) as CSSProperties;
}

"use client";

import { useSyncExternalStore } from "react";
import { cssVars } from "@/components/ui";
import { localMinuteOf } from "@/lib/dates";
import { minutePosition } from "@/lib/day-chart";
import { formatClock } from "@/lib/display";

// The current minute, ticking. The server snapshot is null (and React reuses it while
// hydrating), so a page never disagrees with the HTML it was sent.
const MINUTE = 60_000;
const subscribe = (onChange: () => void) => {
  const timer = setInterval(onChange, 5000);
  return () => clearInterval(timer);
};
const getSnapshot = () => Math.floor(Date.now() / MINUTE);

function useNow(): Date | null {
  const minute = useSyncExternalStore<number | null>(subscribe, getSnapshot, () => null);
  return minute === null ? null : new Date(minute * MINUTE);
}

/** The time at the business. `initial` is what the server rendered, until the browser's clock takes over. */
export function Clock({ timeZone, locale, initial }: { timeZone: string; locale: string; initial: string }) {
  const now = useNow();
  return <>{now ? formatClock(now, timeZone, locale) : initial}</>;
}

/**
 * The red "now" line on a chart: on one generic day, or on a real range when `from`/`to`
 * (ISO) are given, where it only shows while the range includes now.
 */
export function NowLine({ timeZone, locale, from, to, label = true }: { timeZone: string; locale: string; from?: string; to?: string; label?: boolean }) {
  const now = useNow();
  if (!now) return null;
  let at = minutePosition(localMinuteOf(now, timeZone));
  if (from && to) {
    const start = Date.parse(from);
    at = (now.getTime() - start) / (Date.parse(to) - start);
    if (at < 0 || at >= 1) return null;
  }
  return (
    <span className="now-line" style={cssVars({ s: at })} aria-hidden="true">
      {label && <i>{formatClock(now, timeZone, locale)}</i>}
    </span>
  );
}

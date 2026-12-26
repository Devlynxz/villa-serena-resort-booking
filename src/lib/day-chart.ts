import { type LocalDate, MINUTES_PER_DAY, addDays, localDateOf, localMinuteOf } from "./dates";
import type { BookingStatus } from "./booking-status";
import { formatHour } from "./display";

// Geometry for the "day" charts: one business day drawn as a sky from 6 AM to noon the next
// day, long enough to show an overnight stay whole. Positions are fractions (0–1) of that
// range; globals.css turns them into places on screen, down a phone or across a laptop.

export const CHART_START_MINUTE = 6 * 60;
export const CHART_MINUTES = 30 * 60;

export type Position = { start: number; end: number };

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** A stay starting at a local minute of day and lasting `durationMin`. */
export function dayPosition(startMinute: number, durationMin: number): Position {
  let from = startMinute - CHART_START_MINUTE;
  // Over before the chart opens at 6 AM: it belongs at the far end, before the next morning.
  if (from + durationMin <= 0) from += MINUTES_PER_DAY;
  return { start: clamp(from / CHART_MINUTES), end: clamp((from + durationMin) / CHART_MINUTES) };
}

export function windowMinutes(window: { startMinute: number; endMinute: number; endsNextDay: boolean }): number {
  return window.endMinute - window.startMinute + (window.endsNextDay ? MINUTES_PER_DAY : 0);
}

/** Where a local minute of day falls (each time shows once, from 6 AM onward). */
export function minutePosition(minute: number): number {
  return ((minute - CHART_START_MINUTE + MINUTES_PER_DAY) % MINUTES_PER_DAY) / CHART_MINUTES;
}

/** Labels every six hours along a chart that starts at 6 AM. */
export function dayMarks(locale: string, hours: number = CHART_MINUTES / 60): Array<{ at: number; label: string }> {
  return Array.from({ length: hours / 6 + 1 }, (_, i) => ({ at: (i * 6) / hours, label: formatHour(CHART_START_MINUTE + i * 360, locale) }));
}

/** The part of a booking that falls inside [from, to), or null when none does. */
export function rangePosition(span: { startAt: Date; endAt: Date }, from: Date, to: Date): Position | null {
  const length = to.getTime() - from.getTime();
  const start = clamp((span.startAt.getTime() - from.getTime()) / length);
  const end = clamp((span.endAt.getTime() - from.getTime()) / length);
  return end > start ? { start, end } : null;
}

/** The business day the chart shows at `now`: until 6 AM, last night is still going on. */
export function chartDate(now: Date, timeZone: string): LocalDate {
  const today = localDateOf(now, timeZone);
  return localMinuteOf(now, timeZone) < CHART_START_MINUTE ? addDays(today, -1) : today;
}

export type BarState = "waiting" | "ahead" | "here" | "past";

/** How a booking reads on a staff chart at `now`. */
export function barState(booking: { status: BookingStatus; startAt: Date; endAt: Date }, now: Date): BarState {
  if (booking.status === "PENDING_PAYMENT") return "waiting";
  if (booking.status !== "CONFIRMED" || booking.endAt <= now) return "past";
  return booking.startAt <= now ? "here" : "ahead";
}

type ChartOffering = { mode: "WINDOW" | "SLOT"; startMinute: number | null; endsNextDay: boolean; resources: readonly { id: string }[] };

/**
 * Splits a catalog into the stays drawn on the day chart and everything listed under it.
 * A daytime package at places nothing else uses (a hall for events) isn't an alternative to
 * the other stays, so it's listed, unless that would leave the chart empty. Time-slot
 * services are always listed.
 */
export function splitStays<T extends ChartOffering>(offerings: readonly T[]): { stays: T[]; others: T[] } {
  const windows = offerings.filter((o) => o.mode === "WINDOW");
  const sharesPlace = (o: T) => windows.some((other) => other !== o && other.resources.some((r) => o.resources.some((mine) => mine.id === r.id)));
  const together = windows.filter((o) => o.endsNextDay || sharesPlace(o));
  const stays = (together.length > 0 ? together : windows).toSorted((a, b) => (a.startMinute ?? 0) - (b.startMinute ?? 0));
  return { stays, others: offerings.filter((o) => !stays.includes(o)) };
}

/**
 * A row (or, on a phone, a column) for each stay. Up to three stays get one each; with more,
 * stays that don't overlap share, so they never get too narrow to read.
 */
export function assignRows(positions: readonly Position[]): { rows: number[]; count: number } {
  if (positions.length <= 3) return { rows: positions.map((_, i) => i), count: positions.length };
  const ends: number[] = [];
  const rows = positions.map(({ start, end }) => {
    const free = ends.findIndex((e) => e <= start);
    const row = free === -1 ? ends.length : free;
    ends[row] = end;
    return row;
  });
  return { rows, count: ends.length };
}

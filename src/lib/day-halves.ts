import { type LocalDate, addDays, localDateOf, localMinuteOf, zonedToUtc } from "./dates";

// The staff calendar cuts each day in two: daytime (7 AM to 6 PM) and the night that follows
// (6 PM to 7 AM). A day tour fills one half, an overnight stay the other, and a 22-hour stay
// runs across three.

const DAY_START = 7 * 60;
const NIGHT_START = 18 * 60;

export type Half = "day" | "night";
export const HALVES: readonly Half[] = ["day", "night"];
export type Span = { startAt: Date; endAt: Date };

export function halfSpan(date: LocalDate, half: Half, timeZone: string): Span {
  return half === "day"
    ? { startAt: zonedToUtc(date, DAY_START, timeZone), endAt: zonedToUtc(date, NIGHT_START, timeZone) }
    : { startAt: zonedToUtc(date, NIGHT_START, timeZone), endAt: zonedToUtc(addDays(date, 1), DAY_START, timeZone) };
}

export const overlaps = (a: Span, b: Span): boolean => a.startAt < b.endAt && b.startAt < a.endAt;

/** The half a stay belongs to, by when it starts. */
export const halfOfMinute = (startMinute: number): Half => (startMinute >= DAY_START && startMinute < NIGHT_START ? "day" : "night");

/** The date staff would call "today": until 7 AM, last night is still going on. */
export function staffDate(now: Date, timeZone: string): LocalDate {
  const today = localDateOf(now, timeZone);
  return localMinuteOf(now, timeZone) < DAY_START ? addDays(today, -1) : today;
}

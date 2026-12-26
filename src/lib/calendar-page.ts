import { type LocalDate, addDays, weekdayOf } from "./dates";

// The booking calendar's pages. Page 0 is the next five weeks, so the end of a month never
// opens on an empty grid; every page after it is one whole month.

export type CalendarPage = {
  from: LocalDate;
  to: LocalDate;
  /** Empty cells before the first date, so it falls under its weekday (Sunday first). */
  lead: number;
  /** "2027-01" for a month page, null for the five-week page. */
  month: string | null;
};

const FIRST_PAGE_DAYS = 35;

function monthStart(today: LocalDate, ahead: number): LocalDate {
  const months = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1 + ahead;
  return `${Math.floor(months / 12)}-${String((months % 12) + 1).padStart(2, "0")}-01`;
}

export function calendarPage(index: number, today: LocalDate): CalendarPage {
  if (index <= 0) {
    const from = addDays(today, -weekdayOf(today));
    return { from, to: addDays(from, FIRST_PAGE_DAYS - 1), lead: 0, month: null };
  }
  const from = monthStart(today, index);
  return { from, to: addDays(monthStart(today, index + 1), -1), lead: weekdayOf(from), month: from.slice(0, 7) };
}

/** The page that shows `date`: the five weeks if it's in them, else its month. */
export function calendarPageOf(date: LocalDate, today: LocalDate): number {
  if (date <= calendarPage(0, today).to) return 0;
  const months = (d: LocalDate) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
  // The five weeks can end inside this same month; its last days are on no month page after it.
  return Math.max(1, months(date) - months(today));
}

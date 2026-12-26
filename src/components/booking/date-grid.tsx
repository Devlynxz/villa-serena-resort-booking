"use client";

import { useMemo } from "react";
import { cn } from "@/components/ui";
import { addDays, eachDate, localDateOf, weekdayOf } from "@/lib/dates";
import { formatLocalDate, formatMonth } from "@/lib/display";
import { AvailabilityError } from "./availability-error";
import type { AvailabilityOption } from "./types";
import type { AvailabilityState } from "./use-availability";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const GRID_DAYS = 35;

/** First day of the five-week page that holds `date`, counting from the current week. */
export function gridStart(date: string, today: string): string {
  const first = addDays(today, -weekdayOf(today));
  const days = Math.round((Date.parse(date) - Date.parse(first)) / 86_400_000);
  return addDays(first, Math.max(0, Math.floor(days / GRID_DAYS)) * GRID_DAYS);
}

/** The bookable part of a page. */
export function gridRange(start: string, today: string, last: string): { from: string; to: string } {
  const end = addDays(start, GRID_DAYS - 1);
  return { from: start < today ? today : start, to: end > last ? last : end };
}

const monthLabel = (date: string, locale: string) => formatMonth(date.slice(0, 7), locale);

/**
 * WINDOW mode: five weeks from the current one, one tap per date, so the end of a month
 * never shows an empty grid. A date is open when a matching option starts on it.
 */
export function DateGrid({
  start,
  onStartChange,
  today,
  lastBookableDate,
  timeZone,
  locale,
  weekendDays,
  weekendPrice,
  availability,
  onRetry,
  resourceFilter,
  selected,
  onSelect,
}: {
  start: string;
  onStartChange: (start: string) => void;
  today: string;
  lastBookableDate: string;
  timeZone: string;
  locale: string;
  weekendDays: number[];
  /** Shown in the key; null when weekends cost the same. */
  weekendPrice: string | null;
  availability: AvailabilityState;
  onRetry: () => void;
  resourceFilter: (option: AvailabilityOption) => boolean;
  selected: string | null;
  onSelect: (date: string) => void;
}) {
  const openDates = useMemo(() => {
    if (availability.status !== "ready") return new Set<string>();
    return new Set(availability.options.filter(resourceFilter).map((o) => localDateOf(new Date(o.startAt), timeZone)));
  }, [availability, resourceFilter, timeZone]);

  const end = addDays(start, GRID_DAYS - 1);
  const loading = availability.status === "loading";
  const [from, to] = [monthLabel(start, locale), monthLabel(end, locale)];
  const canGoForward = end < lastBookableDate;
  const arrow = "flex size-11 items-center justify-center rounded-control border border-line-strong hover:border-brand hover:bg-brand-soft disabled:pointer-events-none disabled:opacity-40";

  return (
    <div className="max-w-[34rem] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => onStartChange(addDays(start, -GRID_DAYS))} disabled={start <= today} className={arrow} aria-label="Earlier dates">
          <Chevron direction="left" />
        </button>
        <p className="font-semibold" aria-live="polite">
          {from === to ? from : `${from} to ${to}`}
        </p>
        <button type="button" onClick={() => onStartChange(addDays(start, GRID_DAYS))} disabled={!canGoForward} className={arrow} aria-label="Later dates">
          <Chevron direction="right" />
        </button>
      </div>

      {availability.status === "error" ? (
        <AvailabilityError message={availability.message} onRetry={onRetry} />
      ) : (
        <div aria-busy={loading}>
          <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[0.8125rem] text-ink-muted" aria-hidden="true">
            {WEEKDAYS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {eachDate(start, end).map((date, i) => {
              const inRange = date >= today && date <= lastBookableDate;
              const open = inRange && openDates.has(date);
              const isSelected = date === selected && open;
              const isWeekend = weekendPrice !== null && weekendDays.includes(weekdayOf(date));
              const day = Number(date.slice(8));
              return (
                <button
                  key={date}
                  type="button"
                  disabled={!open}
                  onClick={() => onSelect(date)}
                  aria-pressed={isSelected}
                  aria-label={`${formatLocalDate(date, locale)}${open ? (isWeekend ? ", weekend price" : "") : ", not available"}`}
                  className={cn(
                    "flex h-12 flex-col items-center justify-center rounded-control border leading-none font-semibold transition-colors sm:h-[3.25rem]",
                    loading && inRange && "animate-pulse border-transparent bg-surface-muted text-ink-muted",
                    !loading && open && !isSelected && (isWeekend ? "border-sun-line bg-sun-soft hover:border-brand" : "border-line-strong bg-surface hover:border-brand hover:bg-brand-soft"),
                    !loading && !open && "border-transparent font-normal text-ink-muted line-through decoration-1",
                    isSelected && "border-brand bg-brand text-brand-contrast",
                  )}
                >
                  {day}
                  {(day === 1 || i === 0) && <small className="mt-0.5 text-[0.6875rem] font-normal">{monthLabel(date, locale).slice(0, 3)}</small>}
                </button>
              );
            })}
          </div>
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem] text-ink-muted">
            {weekendPrice && (
              <span className="flex items-center gap-2">
                <span className="size-4 rounded border border-sun-line bg-sun-soft" aria-hidden="true" />
                Weekend price, {weekendPrice}
              </span>
            )}
            <span>Crossed out: not open</span>
          </p>
          {availability.status === "ready" && openDates.size === 0 && (
            <p className="mt-2" role="status">
              Nothing open in these weeks.{" "}
              {canGoForward ? (
                <button type="button" className="font-semibold text-brand-ink underline underline-offset-4" onClick={() => onStartChange(addDays(start, GRID_DAYS))}>
                  See later dates
                </button>
              ) : (
                "Try another stay or place."
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden="true">
      <path
        d={direction === "left" ? "m10 3.5-4.5 4.5 4.5 4.5" : "m6 3.5 4.5 4.5L6 12.5"}
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

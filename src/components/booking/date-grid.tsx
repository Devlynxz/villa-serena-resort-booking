"use client";

import { useMemo } from "react";
import { cn, cssVars } from "@/components/ui";
import { calendarPage } from "@/lib/calendar-page";
import { eachDate, localDateOf } from "@/lib/dates";
import { formatLocalDate, formatMonth } from "@/lib/display";
import { AvailabilityError } from "./availability-error";
import type { AvailabilityOption } from "./types";
import type { AvailabilityState } from "./use-availability";
import type { DayPrice } from "./use-day-prices";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** The bookable part of a calendar page. */
export function pageRange(page: number, today: string, last: string): { from: string; to: string } {
  const { from, to } = calendarPage(page, today);
  return { from: from < today ? today : from, to: to > last ? last : to };
}

/**
 * WINDOW mode: the price is on the date, one tap to choose it. Water blue is open, yellow is
 * a weekend or holiday price, grey is full; each also says so in words.
 */
export function DateGrid({
  page,
  onPageChange,
  today,
  lastBookableDate,
  timeZone,
  locale,
  placeCount,
  prices,
  availability,
  onRetry,
  resourceFilter,
  selected,
  onSelect,
}: {
  page: number;
  onPageChange: (page: number) => void;
  today: string;
  lastBookableDate: string;
  timeZone: string;
  locale: string;
  /** How many places could take this group: "one place left" only means something above one. */
  placeCount: number;
  prices: Map<string, DayPrice> | null;
  availability: AvailabilityState;
  onRetry: () => void;
  resourceFilter: (option: AvailabilityOption) => boolean;
  selected: string | null;
  onSelect: (date: string) => void;
}) {
  /** date → the open places, in the order a booking would take them. */
  const open = useMemo(() => {
    const map = new Map<string, string[]>();
    if (availability.status !== "ready") return map;
    for (const o of availability.options.filter(resourceFilter)) {
      const date = localDateOf(new Date(o.startAt), timeZone);
      map.set(date, [...(map.get(date) ?? []), o.resourceId]);
    }
    return map;
  }, [availability, resourceFilter, timeZone]);

  const { from, to, lead, month } = calendarPage(page, today);
  const loading = availability.status === "loading";
  const canGoForward = to < lastBookableDate;
  const showFew = placeCount > 1;

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <h3 className="mr-auto text-[clamp(1.25rem,2.2vw,1.75rem)]" aria-live="polite">
          {month ? formatMonth(month, locale) : "Next five weeks"}
        </h3>
        <PageArrow direction="left" label="Earlier dates" disabled={page <= 0} onClick={() => onPageChange(page - 1)} />
        <PageArrow direction="right" label="Later dates" disabled={!canGoForward} onClick={() => onPageChange(page + 1)} />
      </div>

      {availability.status === "error" ? (
        <AvailabilityError message={availability.message} onRetry={onRetry} />
      ) : (
        <div aria-busy={loading}>
          <div className="grid grid-cols-7 gap-[3px] pb-1.5 text-[0.8125rem] font-semibold text-ink-muted sm:gap-[5px] sm:text-[0.9375rem]" aria-hidden="true">
            {WEEKDAYS.map((d) => (
              <span key={d} className="pl-1 sm:pl-2">
                {d}
              </span>
            ))}
          </div>
          <div key={`${page}-${loading}`} className={cn("grid grid-cols-7 gap-[3px] sm:gap-[5px]", !loading && "fill")}>
            {lead > 0 && <span style={{ gridColumn: `span ${lead}` }} />}
            {eachDate(from, to).map((date, i) => {
              const day = Number(date.slice(8));
              const label = day === 1 || date === today || (i === 0 && !month) ? `${formatMonth(date.slice(0, 7), locale).slice(0, 3)} ${day}` : String(day);
              const number = <span className={cn("num whitespace-nowrap", label.length > 2 ? "text-[0.8125rem] sm:text-[1.1875rem]" : "text-[1.0625rem] sm:text-[1.1875rem]")}>{label}</span>;
              const cell = "relative flex min-h-[3.9rem] flex-col justify-between rounded-[5px] px-1 py-1.5 text-left leading-tight sm:min-h-20 sm:px-2 sm:py-2";
              const small = "text-xs font-semibold sm:text-[0.9375rem]";

              if (date < today) {
                return (
                  <span key={date} className={cn(cell, "text-ink-muted/80")}>
                    {number}
                  </span>
                );
              }
              const places = open.get(date);
              if (loading || !places) {
                return (
                  <span key={date} className={cn(cell, "bg-surface-muted text-[#5b6b80]", loading && "animate-pulse")}>
                    {number}
                    {!loading && (
                      <span className={small}>
                        {date > lastBookableDate || date === today ? "Closed" : "Full"}
                        <span className="sr-only">, {formatLocalDate(date, locale)}</span>
                      </span>
                    )}
                  </span>
                );
              }
              const price = prices?.get(`${places[0]}|${date}`);
              const few = showFew && places.length === 1;
              const isSelected = date === selected;
              const [, symbol, amount] = /^(\D*)(.*)$/.exec(price?.total ?? "")!;
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => onSelect(date)}
                  aria-pressed={isSelected}
                  aria-label={[formatLocalDate(date, locale), price?.total, price?.special && "weekend or holiday price", few && "one place left"].filter(Boolean).join(", ")}
                  style={cssVars({ i })}
                  className={cn(
                    cell,
                    "open-date",
                    isSelected ? "z-[1] bg-brand text-brand-contrast shadow-[0_0_0_3px_#fff,0_0_0_6px_var(--bright)]" : "bg-water hover:shadow-[inset_0_0_0_3px_var(--ink)]",
                  )}
                >
                  {number}
                  {price ? (
                    <span className={cn("num text-xs tracking-tight sm:text-base", !isSelected && (price.special ? "-ml-0.5 self-start rounded-[3px] bg-sun px-0.5 sm:-ml-1 sm:px-1.5" : "text-brand-ink"))}>
                      <span className="hidden sm:inline">{symbol}</span>
                      {amount}
                    </span>
                  ) : (
                    <span className={small}>Open</span>
                  )}
                  {few && <span className="absolute top-2 right-1 size-2 rounded-full bg-few sm:top-2.5 sm:right-2 sm:size-2.5" />}
                </button>
              );
            })}
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[0.9375rem] text-ink-muted" aria-label="Key">
            <Key className="bg-water">Open</Key>
            <Key className="bg-sun">Weekend or holiday price</Key>
            {showFew && <Key className="size-2.5 rounded-full bg-few">One place left</Key>}
            <Key className="bg-surface-muted">Full or closed</Key>
          </ul>
          {availability.status === "ready" && open.size === 0 && (
            <p className="mt-3 font-semibold" role="status">
              Nothing open in these weeks. {canGoForward ? "See later dates, or try another stay." : "Try another stay or place."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function Key({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <i className={cn("size-4 rounded-[3px]", className)} aria-hidden="true" />
      {children}
    </li>
  );
}

export function PageArrow({ direction, label, disabled, onClick }: { direction: "left" | "right"; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex h-11 w-12 shrink-0 items-center justify-center rounded-control border-[1.5px] border-ink bg-surface enabled:hover:bg-shallow disabled:border-line disabled:text-line-strong"
    >
      <Chevron direction={direction} />
    </button>
  );
}

export function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden="true">
      <path d={direction === "left" ? "m10 3.5-4.5 4.5 4.5 4.5" : "m6 3.5 4.5 4.5L6 12.5"} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

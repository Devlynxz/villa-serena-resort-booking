"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, Icon, Input, Select, buttonStyles } from "@/components/ui";
import { calendarPageOf } from "@/lib/calendar-page";
import { fitsGuests } from "@/lib/capacity";
import { addDays, formatTime, localDateOf, localMinuteOf } from "@/lib/dates";
import { formatLocalDate } from "@/lib/display";
import { DateGrid, pageRange } from "./date-grid";
import { SLOT_PAGE_DAYS, SlotPicker } from "./slot-picker";
import type { AvailabilityOption, FlowOffering, FlowSelection, FlowSettings } from "./types";
import { useAvailability } from "./use-availability";
import { useDayPrices } from "./use-day-prices";
import { hasWhen, selectionQuery, usePreview } from "./use-preview";

const isStaffed = (o: FlowOffering) => o.resources.every((r) => r.type === "STAFF");

/** A new stay starts at its usual group size, with any place and no date. */
const startWith = (o: FlowOffering): FlowSelection => ({
  offering: o.slug,
  resource: o.resources.length === 1 ? o.resources[0]!.id : "any",
  guests: Math.min(Math.max(1, o.includedGuests), o.maxGuests),
  date: null,
  time: null,
});

/**
 * Step one of booking: the stay, the group, and a calendar with the price on every open date.
 * On the front page and on /book. `syncUrl` keeps the choices in the address there, so the
 * page can be shared or refreshed; nothing personal is ever in it.
 */
export function Planner({ offerings, settings, initial, syncUrl = false }: { offerings: FlowOffering[]; settings: FlowSettings; initial: FlowSelection; syncUrl?: boolean }) {
  const { today, lastBookableDate, timeZone, locale } = settings;
  const [selection, setSelection] = useState<FlowSelection>(() => (initial.offering ? initial : startWith(offerings[0]!)));
  const [page, setPage] = useState(() => (selection.date ? calendarPageOf(selection.date, today) : 0));
  const [week, setWeek] = useState(selection.date ?? today);

  const offering = offerings.find((o) => o.slug === selection.offering)!;
  const slot = offering.mode === "SLOT";
  const staffed = isStaffed(offering);
  const range = slot ? { from: week, to: [addDays(week, SLOT_PAGE_DAYS - 1), lastBookableDate].sort()[0]! } : pageRange(page, today, lastBookableDate);
  const { state, retry } = useAvailability(offering.slug, range.from, range.to);
  const prices = useDayPrices(slot ? null : offering.slug, selection.guests, range.from, range.to);
  const { preview, error } = usePreview(offering, selection);

  useEffect(() => {
    if (syncUrl) window.history.replaceState(null, "", `/book?${selectionQuery(selection)}`);
  }, [syncUrl, selection]);

  const update = (patch: Partial<FlowSelection>) => setSelection((s) => ({ ...s, ...patch }));
  const setGuests = (guests: number) => {
    const place = offering.resources.find((r) => r.id === selection.resource);
    update({ guests, ...(place && !fitsGuests(place.capacity, guests) ? { resource: "any" } : {}) });
  };

  const fits = useCallback(
    (o: AvailabilityOption) =>
      (selection.resource === "any" || o.resourceId === selection.resource) && fitsGuests(offering.resources.find((r) => r.id === o.resourceId)?.capacity ?? null, selection.guests),
    [offering, selection.resource, selection.guests],
  );

  // Changing the group or the place can close the chosen date. Only its own page can tell.
  const chosen = hasWhen(offering, selection);
  const onPage = chosen && selection.date! >= range.from && selection.date! <= range.to;
  const gone =
    onPage &&
    state.status === "ready" &&
    !state.options.filter(fits).some((o) => {
      const start = new Date(o.startAt);
      return localDateOf(start, timeZone) === selection.date && (!slot || formatTime(localMinuteOf(start, timeZone)) === selection.time);
    });
  const problem = gone ? "That date isn't open for your group. Pick another." : error?.message;
  const ready = chosen && !problem && preview;

  const place = offering.resources.find((r) => r.id === selection.resource)?.name ?? (staffed ? "first person free" : "any open place");
  const guestsText = offering.maxGuests > 1 ? `, ${selection.guests} ${selection.guests === 1 ? "guest" : "guests"}` : "";
  const placeCount = selection.resource === "any" ? offering.resources.filter((r) => fitsGuests(r.capacity, selection.guests)).length : 1;

  return (
    <div className="grid rounded-xl bg-shallow px-2 py-4 sm:p-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-x-9 lg:p-8">
      <div className="px-1.5 pb-5 sm:px-0">
        <div className="mb-5 flex gap-4">
          <Icon name="calendar" className="size-10 shrink-0 text-bright" />
          <div>
            <h2 className="text-2xl">{staffed ? "Book a time" : "Book your stay"}</h2>
            <p className="text-ink-muted">Set your {slot ? "service" : "stay and guests"}, then pick an open {slot ? "time" : "date"}.</p>
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
          <label className="block sm:col-span-2 lg:col-span-1">
            <span className="mb-1.5 block font-bold">{slot ? "Service" : "Stay"}</span>
            <Select
              value={offering.slug}
              onChange={(e) => {
                setSelection(startWith(offerings.find((o) => o.slug === e.target.value)!));
              }}
            >
              {offerings.map((o) => (
                <option key={o.slug} value={o.slug}>
                  {o.name}, {o.schedule}
                </option>
              ))}
            </Select>
          </label>
          {offering.maxGuests > 1 && <GuestPicker key={offering.slug} offering={offering} value={selection.guests} onChange={setGuests} />}
          {offering.resources.length > 1 && (
            <label className="block">
              <span className="mb-1.5 block font-bold">{staffed ? "With" : "Place"}</span>
              <Select value={selection.resource} onChange={(e) => update({ resource: e.target.value })}>
                <option value="any">{staffed ? "Anyone free" : offering.resources.length === 2 ? "Either place" : "Any place"}</option>
                {offering.resources.map((r) => (
                  <option key={r.id} value={r.id} disabled={!fitsGuests(r.capacity, selection.guests)}>
                    {r.name}
                    {r.capacity !== null && offering.maxGuests > 1 ? `, up to ${r.capacity}` : ""}
                  </option>
                ))}
              </Select>
            </label>
          )}
        </div>
      </div>

      <div className="rounded-card bg-surface px-1.5 py-3 sm:p-5">
        {slot ? (
          <SlotPicker
            pageStart={week}
            onPageChange={setWeek}
            today={today}
            lastBookableDate={lastBookableDate}
            timeZone={timeZone}
            locale={locale}
            availability={state}
            onRetry={retry}
            resourceFilter={fits}
            date={selection.date}
            time={selection.time}
            onSelectDate={(date) => update({ date, time: null })}
            onSelectTime={(time) => update({ time })}
          />
        ) : (
          <DateGrid
            page={page}
            onPageChange={setPage}
            today={today}
            lastBookableDate={lastBookableDate}
            timeZone={timeZone}
            locale={locale}
            placeCount={placeCount}
            prices={prices}
            availability={state}
            onRetry={retry}
            resourceFilter={fits}
            selected={gone ? null : selection.date}
            onSelect={(date) => update({ date })}
          />
        )}
      </div>

      {/* Phones: once a date is chosen the total stays in reach while the calendar scrolls. */}
      <div
        aria-live="polite"
        className={`mt-4 flex flex-wrap items-center gap-x-7 gap-y-3 rounded-card bg-surface px-4 py-4 sm:px-5 lg:col-span-2 ${chosen ? "max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:shadow-[0_-6px_18px_rgb(4_20_47/0.14)]" : ""}`}
      >
        <div className="mr-auto">
          <p className="font-bold">
            {offering.name}
            {selection.date ? ` on ${formatLocalDate(selection.date, locale)}` : `, ${offering.schedule}`}
          </p>
          {problem ? (
            <p className="font-semibold text-danger">{problem}</p>
          ) : (
            <p className="text-ink-muted">{chosen ? `${offering.schedule}. ${place[0]!.toUpperCase()}${place.slice(1)}${guestsText}.` : `Choose an open ${slot ? "time" : "date"} to see your total.`}</p>
          )}
        </div>
        {ready && (
          <div>
            <p className="num text-[1.75rem] leading-tight">{preview.total}</p>
            <p>{preview.isFullPayment ? "Paid when you book" : `${preview.deposit} now, the rest when you arrive`}</p>
          </div>
        )}
        {ready ? (
          <Link href={`/book/details?${selectionQuery(selection)}`} className={buttonStyles({ className: "max-sm:w-full" })}>
            Book this {slot ? "time" : "date"} <Icon name="arrowRight" className="size-5" />
          </Link>
        ) : (
          <Button disabled className="max-sm:w-full">
            {chosen && !problem ? "Working out your total…" : `Choose a ${slot ? "time" : "date"}`}
          </Button>
        )}
      </div>
    </div>
  );
}

function GuestPicker({ offering, value, onChange }: { offering: FlowOffering; value: number; onChange: (n: number) => void }) {
  // Free typing: the number settles into range when the field is left.
  const [draft, setDraft] = useState<string | null>(null);
  const set = (n: number) => onChange(Math.min(offering.maxGuests, Math.max(1, Math.round(n) || 1)));
  const step = "w-12 shrink-0 px-0 text-2xl";
  return (
    <div>
      <label htmlFor="guests" className="mb-1.5 block font-bold">
        Guests
      </label>
      <div className="flex items-center gap-2">
        <Button variant="secondary" className={step} onClick={() => set(value - 1)} disabled={value <= 1} aria-label="One guest fewer">
          −
        </Button>
        <span className="w-20">
          <Input
            id="guests"
            inputMode="numeric"
            aria-describedby={offering.guests ? "guests-hint" : undefined}
            value={draft ?? value}
            onChange={(e) => {
              const text = e.target.value.replace(/\D/g, "").slice(0, 4);
              setDraft(text);
              const n = Number(text);
              if (n >= 1 && n <= offering.maxGuests) onChange(n);
            }}
            onBlur={() => {
              if (draft !== null) set(Number(draft));
              setDraft(null);
            }}
            className="num text-center text-[1.5rem]"
          />
        </span>
        <Button variant="secondary" className={step} onClick={() => set(value + 1)} disabled={value >= offering.maxGuests} aria-label="One guest more">
          +
        </Button>
      </div>
      {offering.guests && (
        <p id="guests-hint" className="mt-1.5 text-[0.9375rem] text-ink-muted">
          {offering.guests}
        </p>
      )}
    </div>
  );
}

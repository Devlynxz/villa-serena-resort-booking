"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { DEMO_PAYMENT_NOTE, DemoNote } from "@/components/demo-note";
import { Button, Field, Icon, Input, Photo, Textarea, cn } from "@/components/ui";
import { fitsGuests } from "@/lib/capacity";
import { addDays, formatTime, localDateOf, localMinuteOf, parseTime } from "@/lib/dates";
import { formatClock, formatLocalDate, formatMinuteOfDay, formatShortDate } from "@/lib/display";
import { type BookingPreviewDTO, createBookingAction, previewBookingAction } from "@/server/actions/booking";
import { DateGrid, gridRange, gridStart } from "./date-grid";
import { SLOT_PAGE_DAYS, SlotPicker } from "./slot-picker";
import type { AvailabilityOption, FlowOffering, FlowSelection, FlowSettings } from "./types";
import { useAvailability } from "./use-availability";

type StepId = "stay" | "guests" | "when" | "details" | "review";
type Details = { name: string; email: string; phone: string; notes: string };
type Errors = Partial<Record<"name" | "email" | "phone", string>>;
type Failure = { message: string; code?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isStaffed = (o: FlowOffering) => o.resources.every((r) => r.type === "STAFF");

/** The second step only asks what the offering leaves open: group size, place or person. */
function stepsFor(offering: FlowOffering | null): StepId[] {
  const asks = !offering || offering.maxGuests > 1 || offering.resources.length > 1;
  return ["stay", ...(asks ? (["guests"] as const) : []), "when", "details", "review"];
}

function stepTitle(id: StepId, offering: FlowOffering | null, services: boolean): string {
  switch (id) {
    case "stay":
      return services ? "Choose a service" : "Choose your stay";
    case "guests":
      if (!offering) return "Guests and place";
      if (offering.maxGuests === 1) return isStaffed(offering) ? "Who would you like?" : "Where?";
      return offering.resources.length > 1 ? `Guests and ${isStaffed(offering) ? "who" : "place"}` : "Guests";
    case "when":
      return offering?.overnight ? "Pick your night" : offering?.mode === "SLOT" ? "Date and time" : "Date";
    case "details":
      return "Your details";
    case "review":
      return "Review and pay";
  }
}

/**
 * The public booking page: one step open at a time, finished steps folded to a line, and
 * the price always in view (beside the steps on a laptop, in a bar at the bottom on a phone).
 * The stay, place, guests, date and time live in the URL (shareable, refresh-safe, nothing
 * personal); the customer's details stay in memory. The server prices and creates the booking.
 */
export function BookingFlow({ offerings, settings, initial }: { offerings: FlowOffering[]; settings: FlowSettings; initial: FlowSelection }) {
  const router = useRouter();
  const [selection, setSelection] = useState<FlowSelection>(initial);
  const [step, setStep] = useState<StepId>(() => (initial.offering ? stepsFor(offerings.find((o) => o.slug === initial.offering)!)[1]! : "stay"));
  const [details, setDetails] = useState<Details>({ name: "", email: "", phone: "", notes: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [agreed, setAgreed] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [booking, startBooking] = useTransition();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const offering = offerings.find((o) => o.slug === selection.offering) ?? null;
  const services = offerings.every((o) => o.mode === "SLOT");
  const steps = stepsFor(offering);
  const current = steps.indexOf(step);

  // Keep the non-personal choices in the URL.
  useEffect(() => {
    const params = new URLSearchParams();
    if (selection.offering) params.set("offering", selection.offering);
    if (selection.resource !== "any") params.set("resource", selection.resource);
    if (selection.guests > 1) params.set("guests", String(selection.guests));
    if (selection.date) params.set("date", selection.date);
    if (selection.time) params.set("time", selection.time);
    const query = params.toString();
    window.history.replaceState(null, "", query ? `/book?${query}` : "/book");
  }, [selection]);

  // Move focus to the step's heading so screen-reader and keyboard users land on the new step.
  const goTo = useCallback((next: StepId) => {
    setStep(next);
    setFailure(null);
    requestAnimationFrame(() => {
      headingRef.current?.focus({ preventScroll: true });
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      headingRef.current?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
    });
  }, []);

  const update = (patch: Partial<FlowSelection>) => setSelection((s) => ({ ...s, ...patch }));

  const chooseOffering = (slug: string) => {
    if (slug === selection.offering) return;
    const next = offerings.find((o) => o.slug === slug)!;
    update({
      offering: slug,
      resource: next.resources.length === 1 ? next.resources[0]!.id : "any",
      guests: Math.min(Math.max(1, next.includedGuests), next.maxGuests),
      date: null,
      time: null,
    });
  };

  const setGuests = (guests: number) => {
    if (!offering) return;
    const place = offering.resources.find((r) => r.id === selection.resource);
    update({ guests, ...(place && !fitsGuests(place.capacity, guests) ? { resource: "any" } : {}) });
  };

  const when = useWhen(offering, selection, settings, step === "when");
  const { preview, error: previewError } = usePreview(offering, selection);
  const hasWhen = Boolean(offering && selection.date && (offering.mode === "WINDOW" || selection.time));

  const canContinue: Record<StepId, boolean> = {
    stay: Boolean(offering),
    guests: true,
    when: hasWhen && Boolean(when.chosen),
    details: true,
    review: Boolean(preview) && (!settings.policies || agreed),
  };

  const validateDetails = (): boolean => {
    const next: Errors = {};
    if (!details.name.trim()) next.name = "Enter your name.";
    if (!EMAIL.test(details.email.trim())) next.email = "Enter an email address like name@example.com.";
    if (details.phone.trim() && !/^\+?[\d\s()-]{7,20}$/.test(details.phone.trim())) next.phone = "Enter a phone number with digits only, like 0900 123 4567.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const book = () =>
    startBooking(async () => {
      setFailure(null);
      const result = await createBookingAction({
        ...selectionRequest(offering!, selection),
        customer: { name: details.name.trim(), email: details.email.trim(), ...(details.phone.trim() ? { phone: details.phone.trim() } : {}) },
        ...(details.notes.trim() ? { notes: details.notes.trim() } : {}),
      });
      if (!result.ok) return setFailure({ message: result.error, code: result.code });
      // Checkout is on the provider's domain; our own pages use client navigation.
      if (result.data.redirectTo.startsWith("/")) router.push(result.data.redirectTo);
      else window.location.assign(result.data.redirectTo);
    });

  const onContinue = () => {
    if (step === "review") return book();
    if (step === "details" && !validateDetails()) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      return;
    }
    goTo(steps[current + 1]!);
  };

  if (offerings.length === 0) {
    return (
      <main className="mx-auto max-w-6xl px-5 py-10 md:px-8">
        <h1 className="text-4xl">Book your visit</h1>
        <p className="mt-3 text-ink-muted">Nothing is open for booking right now. Please contact us directly.</p>
      </main>
    );
  }

  const failed = failure ?? (step === "review" && previewError ? previewError : null);
  const taken = failed?.code?.startsWith("conflict") || failed?.code === "invalid_time" || failed?.code === "outside_booking_window";

  const body: Record<StepId, () => React.ReactNode> = {
    stay: () => <StayStep offerings={offerings} selected={selection.offering} services={services} onChange={chooseOffering} />,
    guests: () => offering && <GuestsStep offering={offering} selection={selection} onGuests={setGuests} onResource={(resource) => update({ resource, date: null, time: null })} />,
    when: () =>
      offering && (
        <>
          {when.view(update)}
          {when.gone && <p className="mt-4 font-semibold text-danger" role="status">That date isn&apos;t open for your group any more. Pick another.</p>}
        </>
      ),
    details: () => <DetailsStep details={details} errors={errors} demo={settings.demo} onChange={setDetails} />,
    review: () => (
      <>
        <PriceLines preview={preview} failed={Boolean(previewError)} />
        {settings.policies && (
          <label className="mt-5 flex cursor-pointer items-start gap-3">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-[1.375rem] shrink-0 accent-[var(--brand)]" />
            <span>
              <span className="font-semibold">I agree to the booking policy.</span> <span className="text-ink-muted">{settings.policies}</span>
            </span>
          </label>
        )}
        <p className="mt-4 text-ink-muted">
          {settings.paymentsEnabled
            ? `We'll hold this for ${settings.holdMinutes} minutes while you pay. The booking is confirmed once the payment goes through.`
            : `We'll hold this for ${settings.holdMinutes} minutes. ${settings.businessName} confirms it once your deposit is recorded.`}
        </p>
        {settings.demo && settings.paymentsEnabled && (
          <div className="mt-4">
            <DemoNote>{DEMO_PAYMENT_NOTE}</DemoNote>
          </div>
        )}
        {failed && (
          <div role="alert" className="mt-4 space-y-3 rounded-control bg-danger-soft p-4">
            <p className="font-semibold text-danger">{failed.message}</p>
            {taken && (
              <Button variant="secondary" size="sm" onClick={() => { update({ date: offering?.mode === "SLOT" ? selection.date : null, time: null }); when.retry(); goTo("when"); }}>
                Pick another {offering?.mode === "SLOT" ? "time" : "date"}
              </Button>
            )}
          </div>
        )}
      </>
    ),
  };

  const cta = step !== "review" ? "Continue" : !settings.paymentsEnabled ? "Hold my booking" : preview ? `Pay ${preview.deposit}` : "Pay";
  const price = offering ? (preview && hasWhen ? { label: "Total", amount: preview.total } : { label: "From", amount: fromPrice(offering, selection.guests) }) : null;
  const action = (className: string) => (
    <Button size="lg" className={className} onClick={onContinue} disabled={!canContinue[step]} loading={booking}>
      {cta}
    </Button>
  );

  return (
    <main className="mx-auto max-w-6xl px-5 pt-6 md:px-8 md:pt-10 lg:grid lg:grid-cols-[1fr_21rem] lg:items-start lg:gap-16">
      <div>
        <h1 className="text-[2.125rem] md:text-5xl">{services ? "Book a time" : "Book your stay"}</h1>
        <ol className="mt-5 border-b border-line">
          {steps.map((id, i) => {
            const title = stepTitle(id, offering, services);
            const number = <span className="w-6 shrink-0 font-semibold">{i + 1}</span>;
            if (i === current) {
              return (
                <li key={id} aria-current="step" className="border-t border-line py-5">
                  <h2 ref={headingRef} tabIndex={-1} className="mb-4 flex scroll-mt-4 items-baseline gap-4 text-[1.625rem] outline-none md:text-3xl">
                    <span className="w-6 shrink-0 font-sans text-base font-semibold">{i + 1}</span>
                    {title}
                  </h2>
                  <div key={id} className="anim-rise">
                    {body[id]()}
                  </div>
                </li>
              );
            }
            if (i > current) {
              return (
                <li key={id} className="flex gap-4 border-t border-line py-4 text-ink-muted">
                  {number}
                  {title}
                </li>
              );
            }
            const [main, sub] = doneLine(id, offering!, selection, details, settings);
            return (
              <li key={id} className="flex items-start gap-4 border-t border-line py-4">
                {number}
                <span className="min-w-0 flex-1 break-words">
                  <span className="font-semibold">{main}</span>
                  {sub && <span className="block text-ink-muted">{sub}</span>}
                </span>
                <button type="button" onClick={() => goTo(id)} className="-my-1.5 min-h-11 px-1 font-semibold text-brand-ink underline underline-offset-4">
                  Change<span className="sr-only"> {title.toLowerCase()}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <aside aria-label={services ? "Your booking" : "Your stay"} className="sticky top-6 hidden overflow-hidden rounded-card border border-line bg-surface lg:block">
        <Photo src={offering?.photo ?? offerings[0]!.photo} alt="" className="h-44 w-full" />
        <div className="p-5">
          <h2 className="text-[1.375rem]">{services ? "Your booking" : "Your stay"}</h2>
          {offering ? (
            <Summary offering={offering} selection={selection} preview={hasWhen ? preview : null} settings={settings} price={price!} />
          ) : (
            <p className="mt-2 text-ink-muted">Choose {services ? "a service" : "a stay"} to see the price here.</p>
          )}
          {action("mt-4 w-full")}
        </div>
      </aside>

      {/* data-action-bar: the public footer leaves room for this bar while it's shown. */}
      <div data-action-bar="narrow" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 md:px-8">
          <p aria-live="polite">
            {price && (
              <>
                <span className="block text-sm text-ink-muted">{price.label}</span>
                <span className="num block text-2xl leading-tight">{price.amount}</span>
              </>
            )}
          </p>
          {action("min-w-36")}
        </div>
      </div>
    </main>
  );
}

const selectionRequest = (offering: FlowOffering, s: FlowSelection) => ({
  offeringSlug: offering.slug,
  resourceId: s.resource,
  date: s.date!,
  ...(offering.mode === "SLOT" ? { startTime: s.time! } : {}),
  guestCount: s.guests,
});

const fromPrice = (o: FlowOffering, guests: number) => o.prices.weekday[Math.max(0, guests - o.includedGuests)] ?? o.price;

function doneLine(id: StepId, offering: FlowOffering, s: FlowSelection, details: Details, settings: FlowSettings): [string, string?] {
  switch (id) {
    case "stay":
      return [offering.name, offering.schedule];
    case "guests": {
      const place = offering.resources.find((r) => r.id === s.resource)?.name ?? (isStaffed(offering) ? "First available" : "Any open place");
      return offering.maxGuests > 1 ? [`${s.guests} ${s.guests === 1 ? "guest" : "guests"}`, place] : [place];
    }
    case "when":
      return [formatLocalDate(s.date!, settings.locale), s.time ? formatMinuteOfDay(parseTime(s.time), settings.locale) : offering.schedule];
    default:
      return [details.name, details.email];
  }
}

/** The server's price for the current choice, once there's a date. Refetched when the choice changes. */
function usePreview(offering: FlowOffering | null, selection: FlowSelection): { preview: BookingPreviewDTO | null; error: Failure | null } {
  const ready = Boolean(offering && selection.date && (offering.mode === "WINDOW" || selection.time));
  const key = ready ? JSON.stringify(selectionRequest(offering!, selection)) : null;
  const [result, setResult] = useState<{ key: string; preview: BookingPreviewDTO | null; error: Failure | null } | null>(null);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    // Tapping + ten times asks once.
    const timer = setTimeout(async () => {
      const r = await previewBookingAction(JSON.parse(key));
      if (!cancelled) setResult({ key, preview: r.ok ? r.data : null, error: r.ok ? null : { message: r.error, code: r.code } });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key]);

  return result && result.key === key ? result : { preview: null, error: null };
}

/** Open dates (or times) for the "when" step, and the option the current choice points at. */
function useWhen(offering: FlowOffering | null, selection: FlowSelection, settings: FlowSettings, active: boolean) {
  const { today, lastBookableDate, timeZone, locale } = settings;
  const slot = offering?.mode === "SLOT";
  const [grid, setGrid] = useState(() => gridStart(selection.date ?? today, today));
  const [page, setPage] = useState(selection.date ?? today);
  const range = slot ? { from: page, to: [addDays(page, SLOT_PAGE_DAYS - 1), lastBookableDate].sort()[0]! } : gridRange(grid, today, lastBookableDate);
  const { state, retry } = useAvailability(active && offering ? offering.slug : null, range.from, range.to);

  const fits = useCallback(
    (o: AvailabilityOption) =>
      (selection.resource === "any" || o.resourceId === selection.resource) &&
      fitsGuests(offering?.resources.find((r) => r.id === o.resourceId)?.capacity ?? null, selection.guests),
    [offering, selection.resource, selection.guests],
  );

  const chosen = useMemo(() => {
    if (state.status !== "ready" || !selection.date) return null;
    return (
      state.options.filter(fits).find((o) => {
        const start = new Date(o.startAt);
        return localDateOf(start, timeZone) === selection.date && (!slot || formatTime(localMinuteOf(start, timeZone)) === selection.time);
      }) ?? null
    );
  }, [state, selection.date, selection.time, fits, timeZone, slot]);

  // Paging away from the chosen date doesn't make it unavailable; only call it gone on its own page.
  const onPage = selection.date !== null && selection.date >= range.from && selection.date <= range.to;
  const gone = state.status === "ready" && onPage && !chosen && (!slot || selection.time !== null);
  const extra = Math.max(0, selection.guests - (offering?.includedGuests ?? 0));

  const view = (update: (patch: Partial<FlowSelection>) => void) =>
    slot ? (
      <SlotPicker
        pageStart={page}
        onPageChange={setPage}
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
        start={grid}
        onStartChange={setGrid}
        today={today}
        lastBookableDate={lastBookableDate}
        timeZone={timeZone}
        locale={locale}
        weekendDays={settings.weekendDays}
        weekendPrice={offering?.prices.weekend?.[extra] ?? null}
        availability={state}
        onRetry={retry}
        resourceFilter={fits}
        selected={selection.date}
        onSelect={(date) => update({ date, time: null })}
      />
    );

  return { chosen: chosen ?? (state.status === "ready" && !onPage && selection.date ? true : null), gone, view, retry };
}

function Summary({
  offering,
  selection,
  preview,
  settings,
  price,
}: {
  offering: FlowOffering;
  selection: FlowSelection;
  preview: BookingPreviewDTO | null;
  settings: FlowSettings;
  price: { label: string; amount: string };
}) {
  const { timeZone, locale } = settings;
  const at = (iso: string) => `${formatShortDate(new Date(iso), timeZone, locale)}, ${formatClock(new Date(iso), timeZone, locale)}`;
  const services = offering.mode === "SLOT";
  return (
    <div aria-live="polite">
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 [&>dd]:text-right [&>dt]:text-ink-muted">
        <dt>{services ? "Service" : "Stay"}</dt>
        <dd>{offering.name}</dd>
        {offering.maxGuests > 1 && (
          <>
            <dt>Guests</dt>
            <dd>{selection.guests}</dd>
          </>
        )}
        <dt>{services ? "Starts" : "Arrive"}</dt>
        <dd>{preview ? at(preview.startAt) : services ? "Pick a time" : "Pick a date"}</dd>
        {preview && (
          <>
            <dt>{services ? "Ends" : "Leave"}</dt>
            <dd>{at(preview.endAt)}</dd>
          </>
        )}
      </dl>
      <dl className="mt-3.5 grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-1 border-t border-line pt-3.5 [&>dd]:text-right">
        <dt>{price.label}</dt>
        <dd className="num text-[1.75rem] leading-tight">{price.amount}</dd>
        {preview && !preview.isFullPayment && (
          <>
            <dt className="text-ink-muted">Pay now ({preview.depositPercent}%)</dt>
            <dd>{preview.deposit}</dd>
          </>
        )}
      </dl>
    </div>
  );
}

// ─── Steps ──────────────────────────────────────────────────────────────────

function Option({
  name,
  checked,
  disabled = false,
  onChange,
  photo,
  icon,
  children,
}: {
  name: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  photo: string | null;
  icon?: "users" | "door";
  children: React.ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex items-start gap-4 rounded-card border p-3 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-ink",
        disabled ? "border-line bg-surface-muted text-ink-muted" : "cursor-pointer",
        !disabled && (checked ? "border-brand bg-brand-soft shadow-[inset_0_0_0_1px_var(--brand)]" : "border-line hover:border-brand"),
      )}
    >
      <input type="radio" name={name} checked={checked} disabled={disabled} onChange={onChange} className="sr-only" />
      {photo ? (
        <Photo src={photo} alt="" className={cn("aspect-[4/3] w-24 shrink-0 rounded-control sm:w-32", disabled && "opacity-60 grayscale")} />
      ) : (
        icon && (
          <span className="flex aspect-[4/3] w-24 shrink-0 items-center justify-center rounded-control bg-surface-muted text-ink-muted sm:w-32">
            <Icon name={icon} className="size-6" />
          </span>
        )
      )}
      <span className="min-w-0 flex-1">{children}</span>
    </label>
  );
}

function StayStep({ offerings, selected, services, onChange }: { offerings: FlowOffering[]; selected: string | null; services: boolean; onChange: (slug: string) => void }) {
  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">{services ? "Service" : "Stay"}</legend>
      {offerings.map((o) => (
        <Option key={o.slug} name="offering" checked={o.slug === selected} onChange={() => onChange(o.slug)} photo={o.photo}>
          <span className="flex flex-wrap items-baseline justify-between gap-x-4">
            <span className="font-semibold">{o.name}</span>
            <span className="num text-xl">{o.price}</span>
          </span>
          <span className="block text-ink-muted">{o.schedule}</span>
          {o.description && <span className="block text-ink-muted">{o.description}</span>}
        </Option>
      ))}
    </fieldset>
  );
}

function GuestsStep({
  offering,
  selection,
  onGuests,
  onResource,
}: {
  offering: FlowOffering;
  selection: FlowSelection;
  onGuests: (guests: number) => void;
  onResource: (id: string) => void;
}) {
  const staffed = isStaffed(offering);
  const icon = staffed ? "users" : "door";
  const guests = selection.guests;
  return (
    <div className="space-y-6">
      {offering.maxGuests > 1 && <GuestPicker offering={offering} value={guests} onChange={onGuests} />}
      {offering.resources.length > 1 && (
        <fieldset className="space-y-3">
          <legend className={offering.maxGuests > 1 ? "mb-3 font-semibold" : "sr-only"}>{staffed ? "Who would you like?" : "Where?"}</legend>
          <Option name="resource" checked={selection.resource === "any"} onChange={() => onResource("any")} photo={staffed ? null : offering.photo} icon={icon}>
            <span className="block font-semibold">No preference</span>
            <span className="text-ink-muted">{staffed ? "The first person who's free." : "We'll give you the first open place that fits."}</span>
          </Option>
          {offering.resources.map((r) => {
            const fits = fitsGuests(r.capacity, guests);
            return (
              <Option key={r.id} name="resource" checked={selection.resource === r.id} disabled={!fits} onChange={() => onResource(r.id)} photo={r.photo} icon={icon}>
                <span className="block font-semibold">{r.name}</span>
                <span className="text-ink-muted">
                  {!fits
                    ? `Too small for ${guests} guests. Holds up to ${r.capacity}.`
                    : [r.capacity !== null && offering.maxGuests > 1 ? `Holds up to ${r.capacity}.` : null, r.description].filter(Boolean).join(" ")}
                </span>
              </Option>
            );
          })}
        </fieldset>
      )}
    </div>
  );
}

function GuestPicker({ offering, value, onChange }: { offering: FlowOffering; value: number; onChange: (n: number) => void }) {
  // Free typing: the number settles into range when the field is left.
  const [draft, setDraft] = useState<string | null>(null);
  const set = (n: number) => onChange(Math.min(offering.maxGuests, Math.max(1, Math.round(n) || 1)));
  return (
    <div>
      <label htmlFor="guests" className="font-semibold">
        How many guests?
      </label>
      {offering.guests && (
        <p id="guests-hint" className="text-ink-muted">
          {offering.guests}
        </p>
      )}
      <div className="mt-3 flex items-center gap-3">
        <Button variant="secondary" size="lg" className="w-12 px-0 text-xl" onClick={() => set(value - 1)} disabled={value <= 1} aria-label="One guest fewer">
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
            className="num h-12 text-center text-[1.625rem]"
          />
        </span>
        <Button variant="secondary" size="lg" className="w-12 px-0 text-xl" onClick={() => set(value + 1)} disabled={value >= offering.maxGuests} aria-label="One guest more">
          +
        </Button>
      </div>
    </div>
  );
}

function DetailsStep({ details, errors, demo, onChange }: { details: Details; errors: Errors; demo: boolean; onChange: (d: Details) => void }) {
  const set = (key: keyof Details) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...details, [key]: e.target.value });
  return (
    <div className="max-w-2xl space-y-5">
      {demo && <DemoNote>This is a demo. Please don&apos;t use your real name, email or phone. Other visitors can see what you enter until the nightly reset.</DemoNote>}
      <Field label="Full name" required error={errors.name}>
        {(c) => <Input {...c} value={details.name} onChange={set("name")} autoComplete={demo ? "off" : "name"} />}
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Email" required error={errors.email} hint={demo ? "No email is sent from this demo." : "We'll send your confirmation here."}>
          {(c) => <Input {...c} type="email" value={details.email} onChange={set("email")} autoComplete={demo ? "off" : "email"} inputMode="email" />}
        </Field>
        <Field label="Mobile number" error={errors.phone} hint="In case we need to reach you on the day.">
          {(c) => <Input {...c} type="tel" value={details.phone} onChange={set("phone")} autoComplete={demo ? "off" : "tel"} />}
        </Field>
      </div>
      <Field label="Anything we should know?">
        {(c) => <Textarea {...c} rows={3} value={details.notes} onChange={set("notes")} maxLength={1000} placeholder="Arrival time, a birthday, a request" />}
      </Field>
    </div>
  );
}

function PriceLines({ preview, failed }: { preview: BookingPreviewDTO | null; failed: boolean }) {
  if (!preview) {
    if (failed) return null;
    return (
      <div className="space-y-2" aria-busy="true">
        <span className="sr-only">Working out the price…</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-6 animate-pulse rounded bg-surface-muted" />
        ))}
      </div>
    );
  }
  const row = "flex items-baseline justify-between gap-4";
  return (
    <dl className="max-w-2xl space-y-2">
      {preview.lines.map((line, i) => {
        // Base → weekend → special rate are successive prices: earlier ones are shown struck through.
        const superseded = line.kind === "price" && preview.lines.slice(i + 1).some((l) => l.kind === "price");
        return (
          <div key={`${line.label}-${i}`} className={cn(row, "text-ink-muted", superseded && "line-through")}>
            <dt>{line.label}</dt>
            <dd className={superseded ? undefined : "text-ink"}>{line.amount}</dd>
          </div>
        );
      })}
      <div className={cn(row, "border-t border-line pt-3")}>
        <dt className="font-semibold">Total</dt>
        <dd className="num text-[1.75rem] leading-tight">{preview.total}</dd>
      </div>
      <div className={row}>
        <dt>{preview.isFullPayment ? "Pay now" : `Pay now (${preview.depositPercent}%)`}</dt>
        <dd className="font-semibold">{preview.deposit}</dd>
      </div>
      {!preview.isFullPayment && (
        <div className={cn(row, "text-ink-muted")}>
          <dt>Pay on arrival</dt>
          <dd>{preview.balance}</dd>
        </div>
      )}
    </dl>
  );
}

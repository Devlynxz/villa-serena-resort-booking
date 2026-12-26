"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { DEMO_PAYMENT_NOTE, DemoNote } from "@/components/demo-note";
import { Button, Field, Input, Photo, Textarea, buttonStyles, cn } from "@/components/ui";
import { parseTime } from "@/lib/dates";
import { formatLocalDate, formatMinuteOfDay } from "@/lib/display";
import { type BookingPreviewDTO, createBookingAction } from "@/server/actions/booking";
import type { FlowOffering, FlowSelection, FlowSettings } from "./types";
import { type Failure, selectionQuery, selectionRequest, usePreview } from "./use-preview";

type Details = { name: string; email: string; phone: string; notes: string };
type Errors = Partial<Record<"name" | "email" | "phone" | "agreed", string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s()-]{7,20}$/;

// Going back to change the date keeps what was typed. Memory only: gone when the tab closes.
let draft: Details = { name: "", email: "", phone: "", notes: "" };

/** Step two of booking: the guest's details beside the stay and its price. The server prices and creates the booking. */
export function DetailsForm({ offering, selection, settings }: { offering: FlowOffering; selection: FlowSelection; settings: FlowSettings }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [details, setDetails] = useState<Details>(draft);
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<Failure | null>(null);
  const [booking, startBooking] = useTransition();
  const { preview, error: previewError } = usePreview(offering, selection);

  const set = (key: keyof Details) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    draft = { ...details, [key]: e.target.value };
    setDetails(draft);
  };

  const validate = (): boolean => {
    const next: Errors = {};
    if (!details.name.trim()) next.name = "Enter your full name.";
    if (!EMAIL.test(details.email.trim())) next.email = "Enter an email like name@example.com.";
    if (details.phone.trim() && !PHONE.test(details.phone.trim())) next.phone = "Enter a phone number with digits only, like 0900 123 4567.";
    if (settings.policies && !agreed) next.agreed = "Tick the box to agree to the booking policy.";
    setErrors(next);
    if (Object.keys(next).length === 0) return true;
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
    return false;
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (booking || !validate()) return;
    startBooking(async () => {
      setFailure(null);
      const result = await createBookingAction({
        ...selectionRequest(offering, selection),
        customer: { name: details.name.trim(), email: details.email.trim(), ...(details.phone.trim() ? { phone: details.phone.trim() } : {}) },
        ...(details.notes.trim() ? { notes: details.notes.trim() } : {}),
      });
      if (!result.ok) return setFailure({ message: result.error, code: result.code });
      draft = { name: "", email: "", phone: "", notes: "" };
      // Checkout is on the provider's domain; our own pages use client navigation.
      if (result.data.redirectTo.startsWith("/")) router.push(result.data.redirectTo);
      else window.location.assign(result.data.redirectTo);
    });
  };

  const { demo } = settings;
  const slot = offering.mode === "SLOT";
  const failed = failure ?? previewError;
  const taken = failed?.code?.startsWith("conflict") || failed?.code === "invalid_time" || failed?.code === "outside_booking_window";
  const change = (without: Partial<FlowSelection> = {}) => `/book?${selectionQuery({ ...selection, ...without })}`;
  const place = offering.resources.find((r) => r.id === selection.resource);
  const where = place?.name ?? (offering.resources.every((r) => r.type === "STAFF") ? "First person free" : "Any open place");

  return (
    <main className="wrap pt-8 pb-16 md:pt-10">
      <h1>Who&apos;s coming?</h1>
      <div className="mt-7 grid items-start gap-x-[clamp(2rem,6vw,5rem)] gap-y-9 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <form ref={formRef} onSubmit={submit} noValidate className="space-y-5 max-lg:order-2">
          {demo && <DemoNote>This is a demo. Please don&apos;t use your real name, email or phone. Other visitors can see what you enter until the nightly reset.</DemoNote>}
          <Field label="Full name" required error={errors.name}>
            {(c) => <Input {...c} value={details.name} onChange={set("name")} autoComplete={demo ? "off" : "name"} />}
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Email" required error={errors.email} hint={demo ? "No email is sent from this demo." : "Your booking code goes here."}>
              {(c) => <Input {...c} type="email" value={details.email} onChange={set("email")} autoComplete={demo ? "off" : "email"} inputMode="email" />}
            </Field>
            <Field label="Mobile number" error={errors.phone} hint="In case we need you on the day.">
              {(c) => <Input {...c} type="tel" value={details.phone} onChange={set("phone")} autoComplete={demo ? "off" : "tel"} />}
            </Field>
          </div>
          <Field label="Anything we should know?">
            {(c) => <Textarea {...c} rows={3} value={details.notes} onChange={set("notes")} maxLength={1000} placeholder="Arrival time, a birthday, a request" />}
          </Field>

          {settings.policies && (
            <div>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  aria-invalid={errors.agreed ? true : undefined}
                  aria-describedby="policy"
                  className="size-[1.375rem] shrink-0 accent-[var(--brand)]"
                />
                I agree to the booking policy
              </label>
              <p id="policy" className="pl-[2.125rem] text-[0.9375rem] text-ink-muted">
                {settings.policies}
              </p>
              {errors.agreed && <p className="mt-1 pl-[2.125rem] text-[0.9375rem] font-semibold text-danger">{errors.agreed}</p>}
            </div>
          )}

          {demo && settings.paymentsEnabled && <DemoNote>{DEMO_PAYMENT_NOTE}</DemoNote>}
          {failed && (
            <div role="alert" className="space-y-3 rounded-control bg-danger-soft p-4">
              <p className="font-semibold text-danger">{failed.message}</p>
              {taken && (
                <Link href={change({ date: slot ? selection.date : null, time: null })} className={buttonStyles({ variant: "secondary", size: "sm" })}>
                  Pick another {slot ? "time" : "date"}
                </Link>
              )}
            </div>
          )}
          <div>
            <Button type="submit" loading={booking} disabled={Boolean(previewError)} className="max-sm:w-full">
              {settings.paymentsEnabled ? "Continue to payment" : "Hold my booking"}
            </Button>
            <p className="mt-2 text-[0.9375rem] text-ink-muted">
              {settings.paymentsEnabled
                ? `We'll keep this ${slot ? "time" : "date"} for you for ${settings.holdMinutes} minutes while you pay.`
                : `We'll keep this ${slot ? "time" : "date"} for ${settings.holdMinutes} minutes. ${settings.businessName} confirms it once your deposit is recorded.`}
            </p>
          </div>
        </form>

        <aside aria-label="Your stay" className="overflow-hidden rounded-lg bg-shallow">
          <Photo src={place?.photo ?? offering.photo} alt="" priority className="h-32 w-full sm:h-[10.6rem]" />
          <div className="p-5 sm:p-6">
            <h2 className="text-xl">{formatLocalDate(selection.date!, settings.locale)}</h2>
            <p>{selection.time ? `${formatMinuteOfDay(parseTime(selection.time), settings.locale)}, ${offering.schedule}` : offering.schedule}</p>
            <p>
              {offering.name}. {where}
              {offering.maxGuests > 1 && `, ${selection.guests} ${selection.guests === 1 ? "guest" : "guests"}`}
            </p>
            <Link href={change()} className="link">
              Change
            </Link>
            <PriceLines preview={preview} failed={Boolean(previewError)} />
          </div>
        </aside>
      </div>
    </main>
  );
}

function PriceLines({ preview, failed }: { preview: BookingPreviewDTO | null; failed: boolean }) {
  if (!preview) {
    if (failed) return null;
    return (
      <div className="mt-2 space-y-2" aria-busy="true">
        <span className="sr-only">Working out the price…</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-6 animate-pulse rounded bg-water" />
        ))}
      </div>
    );
  }
  const row = "flex items-baseline justify-between gap-4";
  return (
    <dl className="mt-2 space-y-1.5">
      {preview.lines.map((line, i) => {
        // Base → weekend → special rate are successive prices: earlier ones are shown struck through.
        const superseded = line.kind === "price" && preview.lines.slice(i + 1).some((l) => l.kind === "price");
        return (
          <div key={`${line.label}-${i}`} className={cn(row, superseded && "text-ink-muted line-through")}>
            <dt className="text-ink-muted">{line.label}</dt>
            <dd>{line.amount}</dd>
          </div>
        );
      })}
      <div className={cn(row, "border-t-[1.5px] border-ink pt-2 font-bold")}>
        <dt>Total</dt>
        <dd className="num text-2xl leading-tight">{preview.total}</dd>
      </div>
      <div className={cn(row, "font-bold")}>
        <dt>Pay now</dt>
        <dd>{preview.deposit}</dd>
      </div>
      {!preview.isFullPayment && (
        <div className={row}>
          <dt className="text-ink-muted">Pay when you arrive</dt>
          <dd>{preview.balance}</dd>
        </div>
      )}
    </dl>
  );
}

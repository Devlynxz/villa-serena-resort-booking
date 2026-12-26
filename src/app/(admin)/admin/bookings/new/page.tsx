import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, AdminCheckbox, AdminField } from "@/components/admin/action-form";
import { DemoNote } from "@/components/demo-note";
import { isValidLocalDate, localDateOf } from "@/lib/dates";
import { describeSchedule } from "@/lib/display";
import { createManualBookingAction } from "@/server/actions/admin/bookings";
import { listPublicOfferings } from "@/server/data/public";
import { isDemo } from "@/server/demo";
import { requireArea } from "@/server/session";
import { adminFormat } from "../../_shared/format";

export const metadata: Metadata = { title: "Add a booking", robots: { index: false } };

type Search = Promise<{ offering?: string | string[]; date?: string | string[]; place?: string | string[] }>;

// Walk-ins and bookings taken over Messenger/phone. Same createBooking as the website,
// so the same rules apply (no double booking, blocks, buffers, grid); staff just aren't
// bound by the online lead time or booking horizon.
// Open stays on the calendar link here with ?offering=, ?date= and ?place= already chosen.
export default async function NewBookingPage({ searchParams }: { searchParams: Search }) {
  await requireArea("bookings");
  const [params, offerings, f] = await Promise.all([searchParams, listPublicOfferings(), adminFormat()]);
  const chosen = offerings.find((o) => o.id === params.offering);
  const date = typeof params.date === "string" && isValidLocalDate(params.date) ? params.date : localDateOf(new Date(), f.tz);
  const resources = [...new Map((chosen ? [chosen] : offerings).flatMap((o) => o.resources).map((r) => [r.id, r])).values()];
  const place = resources.find((r) => r.id === params.place)?.id ?? "any";
  const hasSlots = offerings.some((o) => o.mode === "SLOT");

  return (
    <div className="max-w-5xl">
      <h1>Add a booking</h1>
      <p className="mt-1.5 mb-8 max-w-prose text-ink-muted">
        For walk-ins, calls and messages. It follows the same rules as the website, so it can&apos;t be double-booked.{" "}
        <Link href="/admin/calendar" className="font-semibold text-brand-ink underline underline-offset-4">
          See what&apos;s open
        </Link>
      </p>
      <ActionForm key={`${chosen?.id}-${date}-${place}`} action={createManualBookingAction} submitLabel="Save booking" className="space-y-6">
        <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
          <fieldset className="min-w-0 space-y-4">
            <legend className="mb-4 text-[1.375rem] font-bold">The stay</legend>
            <AdminField
              name="offeringId"
              label="Stay"
              type="select"
              required
              defaultValue={chosen?.id ?? offerings[0]?.id}
              options={offerings.map((o) => ({ value: o.id, label: `${o.name} (${describeSchedule(o, f.locale)})` }))}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField name="date" label="Arrival date" type="date" required defaultValue={date} />
              <AdminField name="guestCount" label="Guests" type="number" required min={1} defaultValue={chosen?.includedGuests ?? 1} />
            </div>
            {hasSlots && <AdminField name="startTime" label="Start time" type="time" hint="For time slots only. Packages use their fixed time." />}
            <AdminField
              name="resourceId"
              label="Place"
              required
              type="select"
              defaultValue={place}
              hint="Must be one the package is offered at."
              options={[{ value: "any", label: "First available" }, ...resources.map((r) => ({ value: r.id, label: r.name }))]}
            />
            <AdminField name="customerNotes" label="Guest's request" type="textarea" rows={2} />
          </fieldset>
          <fieldset className="min-w-0 space-y-4">
            <legend className="mb-4 text-[1.375rem] font-bold">The guest</legend>
            {isDemo() && <DemoNote>This is a demo. Please make up a guest. Other visitors can see what you enter until the nightly reset.</DemoNote>}
            <AdminField
              name="source"
              label="How did they book?"
              required
              type="select"
              defaultValue={chosen ? "MESSAGE" : "WALK_IN"}
              options={[
                { value: "WALK_IN", label: "Walk-in" },
                { value: "MESSAGE", label: "Message or phone" },
              ]}
            />
            <AdminField name="customerName" label="Guest name" required autoComplete="off" />
            <AdminField name="customerEmail" label="Email" type="email" required autoComplete="off" />
            <AdminField name="customerPhone" label="Phone" type="tel" autoComplete="off" />
            <AdminField name="internalNotes" label="Staff note" type="textarea" rows={2} hint="Only staff see this." />
          </fieldset>
        </div>
        <AdminCheckbox
          name="awaitingPayment"
          label="Still waiting for payment"
          hint="Keeps the booking pending (it won't expire) until you record a payment. Leave unticked to confirm it now."
        />
      </ActionForm>
    </div>
  );
}

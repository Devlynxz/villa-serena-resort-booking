import type { Metadata } from "next";
import Link from "next/link";
import { DEMO_PAYMENT_NOTE, DemoNote } from "@/components/demo-note";
import { buttonStyles } from "@/components/ui";
import { formatClock, formatLongDate } from "@/lib/display";
import { formatMoney, money } from "@/lib/money";
import { normalizeReferenceCode } from "@/lib/reference-code";
import { type CustomerBookingView, findCustomerBooking } from "@/server/data/public";
import { type BusinessSettings, getSettings } from "@/server/data/settings";
import { canViewBooking } from "@/server/booking-access";
import { isDemo } from "@/server/demo";
import { env } from "@/server/env";
import { reservaConfig } from "@reserva/config";
import { HoldCountdown } from "./hold-countdown";
import { PayDepositButton } from "./pay-deposit-button";

export const metadata: Metadata = { title: "Your booking", robots: { index: false, follow: false } };

const LOCALE = reservaConfig.locale;

type Props = { params: Promise<{ ref: string }>; searchParams: Promise<{ t?: string | string[]; paid?: string | string[] }> };

/**
 * A customer's booking. Opens with the unguessable link token (?t=) or the signed cookie
 * /lookup sets. Unknown references and wrong tokens get the SAME page, so it can't be
 * used to check whether a reference exists.
 */
export default async function CustomerBookingPage({ params, searchParams }: Props) {
  const [{ ref }, { t, paid }] = await Promise.all([params, searchParams]);
  const reference = normalizeReferenceCode(decodeURIComponent(ref));
  const found = reference ? await findCustomerBooking(reference) : null;
  const token = typeof t === "string" ? t : undefined;

  if (!reference || !found || !(await canViewBooking(reference, found.accessTokenHash, token))) return <NoAccess />;

  const settings = await getSettings();
  return (
    <Ticket
      booking={found.view}
      settings={settings}
      paymentsEnabled={env().PAYMENT_PROVIDER !== "none"}
      token={token}
      returnedFromCheckout={paid === "1"}
    />
  );
}

function NoAccess() {
  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-md flex-col justify-center gap-4 px-5 py-12">
      <h1>We can&apos;t show this booking</h1>
      <p className="text-ink-muted">
        The link may be incomplete or expired. Look your booking up with its code and the email you booked with.
      </p>
      <Link href="/lookup" className={buttonStyles({ className: "self-start" })}>
        Find my booking
      </Link>
    </main>
  );
}

type StatusCopy = { tone: "booked" | "waiting" | "over"; title: string };

function statusCopy(booking: CustomerBookingView, deposit: string): StatusCopy {
  const ranOut: StatusCopy = { tone: "over", title: "This hold ran out." };
  switch (booking.status) {
    case "PENDING_PAYMENT":
      return booking.holdPassed ? ranOut : { tone: "waiting", title: `Pay ${deposit} to confirm.` };
    case "CONFIRMED":
      return { tone: "booked", title: `You're booked, ${booking.customerName.trim().split(/\s+/)[0]}.` };
    case "EXPIRED":
      return ranOut;
    case "CANCELLED":
      return { tone: "over", title: "This booking was cancelled." };
    case "COMPLETED":
      return { tone: "booked", title: "Thanks for visiting." };
    case "NO_SHOW":
      return { tone: "over", title: "We missed you." };
  }
}

/** The pass takes the color of its status, and always says it in words too. */
const PASS = { booked: "on-navy bg-navy-2 text-white", waiting: "bg-sun", over: "bg-surface-muted" } as const;

function Ticket({
  booking,
  settings,
  paymentsEnabled,
  token,
  returnedFromCheckout,
}: {
  booking: CustomerBookingView;
  settings: BusinessSettings;
  paymentsEnabled: boolean;
  token: string | undefined;
  returnedFromCheckout: boolean;
}) {
  const tz = settings.timezone;
  const fmt = (amount: string) => formatMoney(amount, booking.currency, LOCALE);
  const copy = statusCopy(booking, fmt(booking.depositAmount));
  const pending = booking.status === "PENDING_PAYMENT" && !booking.holdPassed;
  const active = pending || booking.status === "CONFIRMED";
  const balance = money(booking.totalAmount).minus(money(booking.amountPaid));
  const contact = [settings.contactPhone, settings.contactEmail].filter(Boolean).join(" or ");
  const at = (d: Date) => `${formatLongDate(d, tz, LOCALE)}, ${formatClock(d, tz, LOCALE)}`;

  return (
    <main className="wrap pt-8 pb-16 md:pt-10">
      <article aria-labelledby="ticket-title" className="grid overflow-hidden rounded-card bg-shallow md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className={`flex flex-col items-start gap-5 p-6 md:p-10 lg:p-12 ${PASS[copy.tone]}`}>
          <h1 id="ticket-title">{copy.title}</h1>
          <div className="text-lg">
            <StatusMessage booking={booking} settings={settings} pending={pending} contact={contact} />
          </div>

          {/* Read aloud at the front desk, so it's set large. */}
          <p className="mt-auto pt-2">
            <span className="block">Booking code</span>
            <span className="num block text-[clamp(2rem,4.8vw,3.4rem)] leading-tight tracking-[0.02em]">{booking.referenceCode}</span>
          </p>

          {pending && (
            <div className="space-y-3">
              {returnedFromCheckout && (
                <p role="status" className="rounded-control bg-surface px-4 py-3 font-semibold">
                  Thanks! We&apos;re confirming your payment. This page updates by itself.
                </p>
              )}
              {paymentsEnabled && returnedFromCheckout ? (
                // No pay button here: someone who just paid shouldn't be invited to pay again.
                <Link
                  href={`/book/${booking.referenceCode}${token ? `?t=${encodeURIComponent(token)}` : ""}`}
                  className="inline-block font-semibold underline underline-offset-4"
                >
                  I didn&apos;t finish paying
                </Link>
              ) : paymentsEnabled ? (
                <>
                  {isDemo() && <DemoNote>{DEMO_PAYMENT_NOTE}</DemoNote>}
                  <PayDepositButton reference={booking.referenceCode} token={token} label={`Pay ${fmt(booking.depositAmount)}`} />
                </>
              ) : isDemo() ? (
                <DemoNote>
                  This is a demo, so there&apos;s nothing to pay. To see what happens next, open the{" "}
                  <Link href="/admin/bookings" className="font-semibold underline underline-offset-4">
                    staff side
                  </Link>{" "}
                  and record the deposit on this booking.
                </DemoNote>
              ) : (
                <p className="rounded-control bg-sun-soft px-4 py-3">
                  {contact ? `Contact ${settings.businessName} at ${contact} to pay the ${fmt(booking.depositAmount)} deposit and confirm.` : `${settings.businessName} will tell you how to pay the ${fmt(booking.depositAmount)} deposit.`}
                </p>
              )}
            </div>
          )}
          {!active && (
            <Link href="/book" className={buttonStyles()}>
              See open dates
            </Link>
          )}
        </div>

        <div className="p-6 md:p-10 lg:p-12">
          <h2 className="mb-5 text-2xl">{booking.offeringName}</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 [&>dd]:[overflow-wrap:anywhere] [&>dt]:text-ink-muted">
          <dt>{booking.offeringMode === "WINDOW" ? "Arrive" : "Starts"}</dt>
          <dd className="font-semibold">{at(booking.startAt)}</dd>
          <dt>{booking.offeringMode === "WINDOW" ? "Leave" : "Ends"}</dt>
          <dd>{at(booking.endAt)}</dd>
          <dt>{booking.resourceType === "STAFF" ? "With" : "Place"}</dt>
          <dd>{booking.resourceName}</dd>
          {booking.guestCount > 1 && (
            <>
              <dt>Guests</dt>
              <dd>{booking.guestCount}</dd>
            </>
          )}
          <dt>Booked by</dt>
          <dd>
            {booking.customerName}, {booking.customerEmail}
          </dd>
          {booking.customerNotes && (
            <>
              <dt>Your notes</dt>
              <dd>{booking.customerNotes}</dd>
            </>
          )}
          <dt>Total</dt>
          <dd>{fmt(booking.totalAmount)}</dd>
          <dt>Paid</dt>
          <dd>{fmt(booking.amountPaid)}</dd>
          {active && balance.gt(0) && (
            <>
              <dt>{pending ? "Pay now" : "Bring on the day"}</dt>
              <dd className="font-semibold">{pending ? fmt(booking.depositAmount) : formatMoney(balance, booking.currency, LOCALE)}</dd>
            </>
          )}
        </dl>
        </div>
      </article>
      <p className="mt-6 text-ink-muted">
        Keep this page&apos;s link, or open your booking any time from{" "}
        <Link href="/lookup" className="font-semibold text-brand-ink underline underline-offset-4">
          My booking
        </Link>
        .
      </p>
    </main>
  );
}

function StatusMessage({ booking, settings, pending, contact }: { booking: CustomerBookingView; settings: BusinessSettings; pending: boolean; contact: string }) {
  if (pending && booking.holdExpiresAt) {
    return (
      <>
        <p>We&apos;re keeping this for you until {formatClock(booking.holdExpiresAt, settings.timezone, LOCALE)}.</p>
        <HoldCountdown expiresAt={booking.holdExpiresAt.toISOString()} />
      </>
    );
  }
  if (pending) return <p>We&apos;ve noted your booking. It&apos;s confirmed once your deposit arrives.</p>;
  switch (booking.status) {
    case "CONFIRMED":
      return <p>Show this code when you arrive.</p>;
    case "PENDING_PAYMENT":
    case "EXPIRED":
      return <p>The deposit wasn&apos;t paid in time, so the date was opened again.</p>;
    case "COMPLETED":
      return <p>We hope to see your group again.</p>;
    default:
      return <p>{contact ? `Questions? Contact us at ${contact}.` : "Contact us if you have questions."}</p>;
  }
}

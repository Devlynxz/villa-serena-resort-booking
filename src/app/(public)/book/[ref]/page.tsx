import type { Metadata } from "next";
import Link from "next/link";
import { Badge, type BadgeTone, Photo, buttonStyles, cssVars } from "@/components/ui";
import { localMinuteOf } from "@/lib/dates";
import { dayMarks, dayPosition } from "@/lib/day-chart";
import { formatClock, formatLongDate } from "@/lib/display";
import { formatMoney, money } from "@/lib/money";
import { normalizeReferenceCode } from "@/lib/reference-code";
import { type CustomerBookingView, findCustomerBooking } from "@/server/data/public";
import { type BusinessSettings, getSettings } from "@/server/data/settings";
import { canViewBooking } from "@/server/booking-access";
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
      <h1 className="text-[2.125rem]">We can&apos;t show this booking</h1>
      <p className="text-ink-muted">
        The link may be incomplete or expired. Look your booking up with its code and the email you booked with.
      </p>
      <Link href="/lookup" className={buttonStyles({ className: "self-start" })}>
        Find my booking
      </Link>
    </main>
  );
}

type StatusCopy = { tone: BadgeTone; badge: string; title: string };

function statusCopy(booking: CustomerBookingView): StatusCopy {
  const ranOut: StatusCopy = { tone: "neutral", badge: "Expired", title: "This hold ran out." };
  switch (booking.status) {
    case "PENDING_PAYMENT":
      return booking.holdPassed ? ranOut : { tone: "warning", badge: "Waiting for deposit", title: "Almost there." };
    case "CONFIRMED":
      return { tone: "success", badge: "Confirmed", title: `You're booked, ${booking.customerName.trim().split(/\s+/)[0]}.` };
    case "EXPIRED":
      return ranOut;
    case "CANCELLED":
      return { tone: "danger", badge: "Cancelled", title: "This booking was cancelled." };
    case "COMPLETED":
      return { tone: "info", badge: "Completed", title: "Thanks for visiting." };
    case "NO_SHOW":
      return { tone: "neutral", badge: "Did not arrive", title: "We missed you." };
  }
}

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
  const copy = statusCopy(booking);
  const pending = booking.status === "PENDING_PAYMENT" && !booking.holdPassed;
  const active = pending || booking.status === "CONFIRMED";
  const balance = money(booking.totalAmount).minus(money(booking.amountPaid));
  const contact = [settings.contactPhone, settings.contactEmail].filter(Boolean).join(" or ");
  const at = (d: Date) => `${formatLongDate(d, tz, LOCALE)}, ${formatClock(d, tz, LOCALE)}`;

  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-5 pt-8 md:grid-cols-[19rem_1fr] md:items-start md:gap-16 md:px-8 md:pt-12">
      <Photo src={booking.photoUrl} alt="" priority className="arch hidden w-full md:block" />
      <article className={`max-w-2xl ${booking.photoUrl ? "" : "md:col-span-2"}`} aria-labelledby="ticket-title">
        <Badge tone={copy.tone}>{copy.badge}</Badge>
        <h1 id="ticket-title" className="mt-2 text-[2.125rem] md:text-5xl">
          {copy.title}
        </h1>
        <div className="mt-2 text-lg text-ink-muted">
          <StatusMessage booking={booking} settings={settings} pending={pending} contact={contact} fmt={fmt} />
        </div>

        {/* Read aloud at the front desk, so it's set large. */}
        <p className="mt-5">
          <span className="block text-ink-muted">Booking code</span>
          <span className="num block text-[clamp(2.25rem,9vw,3.25rem)] leading-tight tracking-[0.03em]">{booking.referenceCode}</span>
        </p>

        {pending && (
          <div className="mt-5 space-y-3">
            {returnedFromCheckout && (
              <p role="status" className="rounded-control bg-info-soft px-4 py-3 font-medium text-info">
                Thanks! We&apos;re confirming your payment. This page updates by itself.
              </p>
            )}
            {paymentsEnabled ? (
              <PayDepositButton reference={booking.referenceCode} token={token} label={`Pay ${fmt(booking.depositAmount)}`} />
            ) : (
              <p className="rounded-control bg-sun-soft px-4 py-3">
                {contact ? `Contact ${settings.businessName} at ${contact} to pay the ${fmt(booking.depositAmount)} deposit and confirm.` : `${settings.businessName} will tell you how to pay the ${fmt(booking.depositAmount)} deposit.`}
              </p>
            )}
          </div>
        )}

        {booking.offeringMode === "WINDOW" && <DayStrip booking={booking} timeZone={tz} />}

        <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 [&>dd]:break-words [&>dt]:text-ink-muted">
          <dt>{booking.offeringMode === "WINDOW" ? "Stay" : "Service"}</dt>
          <dd>{booking.offeringName}</dd>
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

        <p className="mt-8 border-t border-line pt-4 text-ink-muted">
          Keep this page&apos;s link. You can also open this booking any time with its code and your email on{" "}
          <Link href="/lookup" className="font-semibold text-brand-ink underline underline-offset-4">
            Find my booking
          </Link>
          .
        </p>
      </article>
    </main>
  );
}

/** The stay on its day, from the same chart as the home page. The dates and times are also in the list below. */
function DayStrip({ booking, timeZone }: { booking: CustomerBookingView; timeZone: string }) {
  const minutes = (booking.endAt.getTime() - booking.startAt.getTime()) / 60_000;
  const { start, end } = dayPosition(localMinuteOf(booking.startAt, timeZone), minutes);
  return (
    <div className="mt-6" aria-hidden="true">
      <div className="sky day-strip">
        <b className="anim-grow" style={cssVars({ s: start, e: end })}>
          {booking.offeringName}
        </b>
      </div>
      <div className="day-labels">
        {dayMarks(LOCALE).map((m) => (
          <span key={m.at} style={cssVars({ s: m.at })}>
            {m.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function StatusMessage({
  booking,
  settings,
  pending,
  contact,
  fmt,
}: {
  booking: CustomerBookingView;
  settings: BusinessSettings;
  pending: boolean;
  contact: string;
  fmt: (amount: string) => string;
}) {
  const again = (
    <Link href="/book" className="font-semibold text-brand-ink underline underline-offset-4">
      Book again
    </Link>
  );
  if (pending && booking.holdExpiresAt) {
    return (
      <>
        <p>
          We&apos;re keeping this for you until {formatClock(booking.holdExpiresAt, settings.timezone, LOCALE)}. Pay the {fmt(booking.depositAmount)} deposit to
          confirm it.
        </p>
        <HoldCountdown expiresAt={booking.holdExpiresAt.toISOString()} />
      </>
    );
  }
  if (pending) return <p>We&apos;ve noted your booking and will confirm it once payment is recorded.</p>;
  switch (booking.status) {
    case "CONFIRMED":
      return <p>Show this code when you arrive.</p>;
    case "PENDING_PAYMENT":
    case "EXPIRED":
      return <p>The deposit wasn&apos;t paid in time, so the date was opened again. {again}</p>;
    case "CANCELLED":
      return <p>{contact ? `Questions? Contact us at ${contact}.` : "Contact us if you have questions."}</p>;
    default:
      return <p>We hope to see you again. {again}</p>;
  }
}

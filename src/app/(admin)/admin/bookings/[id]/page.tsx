import type { Metadata } from "next";
import dynamic from "next/dynamic";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, AdminCheckbox, AdminField } from "@/components/admin/action-form";
import { PROVIDER_LABEL, SOURCE_LABEL, STATUS_LABEL, StatusBadge, methodLabel } from "@/components/admin/status-badge";
import { cn, cssVars } from "@/components/ui";
import { nextStatuses } from "@/lib/booking-status";
import { money } from "@/lib/money";
import { idSchema } from "@/lib/validation";
import { changeStatusAction, recordPaymentAction, saveNotesAction } from "@/server/actions/admin/bookings";
import { getBookingDetail } from "@/server/data/admin-bookings";
import { requireArea } from "@/server/session";
import { adminFormat } from "../../_shared/format";

// Dialog-heavy and only needed when staff act on a booking: its own chunk.
const StatusActions = dynamic(() => import("./status-actions").then((m) => m.StatusActions), {
  loading: () => <div className="h-11 w-40 animate-pulse rounded-control bg-surface-muted" />,
});

export const metadata: Metadata = { title: "Booking", robots: { index: false } };

const METHODS = [
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "gcash", label: "GCash (direct)" },
  { value: "maya", label: "Maya (direct)" },
  { value: "card", label: "Card terminal" },
  { value: "other", label: "Other" },
];

export default async function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireArea("bookings");
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const [booking, f] = await Promise.all([getBookingDetail(id), adminFormat()]);
  if (!booking) notFound();

  const now = new Date();
  const actions = nextStatuses(booking.status, "staff", { now, startAt: booking.startAt });
  const balance = money(booking.totalAmount).minus(money(booking.amountPaid));
  const canTakePayment = balance.gt(0) && booking.status !== "EXPIRED" && booking.status !== "CANCELLED";
  // Before the deposit is in, that's what to ask for; after it, the rest.
  const depositDue = money(booking.depositAmount).minus(money(booking.amountPaid));
  const askDeposit = booking.status === "PENDING_PAYMENT" && depositDue.gt(0);
  const due = (askDeposit ? depositDue : balance).toFixed(2);
  const total = money(booking.totalAmount);
  const paidShare = total.gt(0) ? Math.min(1, money(booking.amountPaid).div(total).toNumber()) : 1;
  const m = (amount: string) => f.money(amount, booking.currency);

  const row = "grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 [&>dd]:[overflow-wrap:anywhere] [&>dt]:text-ink-muted";

  return (
    <div>
      <Link href="/admin/bookings" className="link">
        All bookings
      </Link>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words">{booking.customerName}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-3">
            <span className="num">{booking.referenceCode}</span>
            <StatusBadge status={booking.status} />
          </p>
        </div>
        {actions.length > 0 && <StatusActions actions={actions.map((to) => ({ to, label: STATUS_LABEL[to] }))} action={changeStatusAction.bind(null, booking.id)} />}
      </div>

      <div className="mt-8 grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-16">
        <div className="min-w-0">
          <dl className={row}>
            <dt>{booking.offeringMode === "WINDOW" ? "Stay" : "Service"}</dt>
            <dd className="font-bold">{booking.offeringName}</dd>
            <dt>Arrives</dt>
            <dd>{f.when(booking.startAt)}</dd>
            <dt>Leaves</dt>
            <dd>{f.when(booking.endAt)}</dd>
            <dt>{booking.resourceType === "STAFF" ? "With" : "Place"}</dt>
            <dd>{booking.resourceName}</dd>
            <dt>Guests</dt>
            <dd>{booking.guestCount}</dd>
            {booking.customerPhone && (
              <>
                <dt>Phone</dt>
                <dd>
                  <a href={`tel:${booking.customerPhone.replace(/[^\d+]/g, "")}`} className="underline underline-offset-4">
                    {booking.customerPhone}
                  </a>
                </dd>
              </>
            )}
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${booking.customerEmail}`} className="underline underline-offset-4">
                {booking.customerEmail}
              </a>
            </dd>
            <dt>How they booked</dt>
            <dd>
              {SOURCE_LABEL[booking.source]}, {f.when(booking.createdAt)}
            </dd>
            {booking.status === "PENDING_PAYMENT" && booking.holdExpiresAt && (
              <>
                <dt>Hold ends</dt>
                <dd>{f.when(booking.holdExpiresAt)}</dd>
              </>
            )}
            {booking.customerNotes && (
              <>
                <dt>Guest&apos;s request</dt>
                <dd>{booking.customerNotes}</dd>
              </>
            )}
          </dl>

          <div className="mt-8">
            <ActionForm action={saveNotesAction.bind(null, booking.id)} submitLabel="Save note" submitVariant="secondary">
              <AdminField name="internalNotes" label="Staff note" type="textarea" rows={4} defaultValue={booking.internalNotes} hint="Only staff see this." />
            </ActionForm>
          </div>

          <h2 className="mt-10 mb-3">History</h2>
          <ol>
            {booking.events.map((e) => (
              <li key={e.id} className="grid gap-x-4 border-t border-line py-2.5 sm:grid-cols-[11rem_minmax(0,1fr)]">
                <span className="text-ink-muted">{f.when(e.createdAt)}</span>
                <span>
                  {e.fromStatus ? `${STATUS_LABEL[e.fromStatus]} to ${STATUS_LABEL[e.toStatus].toLowerCase()}` : `Created as ${STATUS_LABEL[e.toStatus].toLowerCase()}`}
                  {e.actor ? `, by ${e.actor}` : ""}
                  {e.note && <span className="block text-ink-muted">{e.note}</span>}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <aside aria-labelledby="payment-title" className="min-w-0 space-y-5 rounded-card bg-shallow p-5 sm:p-6">
          <div>
            <h2 id="payment-title">Payment</h2>
            <p className="mt-3">
              {balance.gt(0) ? (
                <>
                  <span className="num text-3xl">{m(due)}</span> {canTakePayment ? (askDeposit ? "deposit due" : "still to pay") : "not paid"}
                </>
              ) : (
                <b>Paid in full</b>
              )}
            </p>
            <div className="meter mt-3 bg-surface" role="img" aria-label={`${Math.round(paidShare * 100)}% paid`}>
              <i style={cssVars({ v: paidShare })} />
            </div>
            <p className="mt-1.5 text-ink-muted">
              {m(booking.amountPaid)} paid of {m(booking.totalAmount)}
            </p>
          </div>
              <dl className="space-y-2">
                {booking.price.lines.map((line, i, lines) => {
                  // Each rate replaces the one before it, so earlier ones are crossed out. Extra guests are added on top.
                  const replaced = line.kind !== "extra_guests" && lines.slice(i + 1).some((l) => l.kind !== "extra_guests");
                  return (
                    <div key={`${line.label}-${i}`} className={cn("flex justify-between gap-4 text-ink-muted", replaced && "line-through")}>
                      <dt>{line.label}</dt>
                      <dd className="tabular-nums">{m(line.amount)}</dd>
                    </div>
                  );
                })}
                <div className="flex justify-between gap-4 border-t border-line pt-2 font-bold">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{m(booking.totalAmount)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt>Deposit</dt>
                  <dd className="tabular-nums">{m(booking.depositAmount)}</dd>
                </div>
                <div className="flex justify-between gap-4 font-semibold">
                  <dt>Balance</dt>
                  <dd className="tabular-nums">{f.money(balance.toFixed(2), booking.currency)}</dd>
                </div>
              </dl>

              {booking.payments.length > 0 && (
                <ul className="divide-y divide-line border-y border-line">
                  {booking.payments.map((p) => (
                    <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                      <span>
                        <span className="font-semibold">{m(p.amount)}</span>, {methodLabel(p.method)}
                        <span className="block text-ink-muted">
                          {f.when(p.createdAt)}, {p.provider === "MANUAL" ? `recorded by ${p.recordedBy ?? "staff"}` : `online with ${PROVIDER_LABEL[p.provider]}`}
                        </span>
                      </span>
                      {p.providerRef && <span className="text-xs text-ink-muted tabular-nums">{p.providerRef}</span>}
                    </li>
                  ))}
                </ul>
              )}

              {canTakePayment && (
                <div className="border-t border-line-strong pt-5">
                  <h3 className="mb-3">Record a payment</h3>
                  <ActionForm action={recordPaymentAction.bind(null, booking.id)} submitLabel="Record payment" resetOnSuccess>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <AdminField name="amount" label="Amount" required inputMode="decimal" defaultValue={due} hint={`Balance ${f.money(balance.toFixed(2), booking.currency)}`} />
                      <AdminField name="method" label="Method" type="select" required options={METHODS} defaultValue="cash" />
                    </div>
                    <AdminField name="note" label="Note" placeholder="Receipt number, who paid…" />
                    {booking.status === "PENDING_PAYMENT" && (
                      <AdminCheckbox name="confirm" label="Also confirm the booking" defaultChecked hint="The customer gets a confirmation email." />
                    )}
                  </ActionForm>
                </div>
              )}
        </aside>
      </div>
    </div>
  );
}

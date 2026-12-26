import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/admin/action-button";
import { HoldTimer } from "@/components/admin/hold-timer";
import { StatusBadge } from "@/components/admin/status-badge";
import { Badge, cn } from "@/components/ui";
import { addDays, localDateOf, zonedToUtc } from "@/lib/dates";
import { halfOfMinute } from "@/lib/day-halves";
import { formatLocalDate } from "@/lib/display";
import { recordCashAction } from "@/server/actions/admin/bookings";
import { type CalendarBooking, calendarItems } from "@/server/data/admin-bookings";
import { listResources } from "@/server/data/admin-catalog";
import { type OpenStay, openStays } from "@/server/data/availability";
import { todayData } from "@/server/data/reports";
import { requireArea } from "@/server/session";
import { adminFormat } from "./_shared/format";

export const metadata: Metadata = { title: "Today", robots: { index: false } };

const LOOK_AHEAD_DAYS = 30;
const groups = (n: number) => (n === 1 ? "1 group is" : `${n} groups are`);
const guests = (n: number) => `${n} ${n === 1 ? "guest" : "guests"}`;

export default async function TodayPage() {
  await requireArea("dashboard");
  const now = new Date();
  const [f, resources] = await Promise.all([adminFormat(), listResources()]);
  const today = localDateOf(now, f.tz);
  const [data, items, open] = await Promise.all([
    todayData(now, f.settings),
    calendarItems(now, zonedToUtc(addDays(today, LOOK_AHEAD_DAYS), 0, f.tz), { now }),
    openStays(today, today, { now, locale: f.locale }),
  ]);
  const places = resources.filter((r) => r.isActive);

  return (
    <div>
      <h1>{formatLocalDate(data.today, f.locale)}</h1>
      <p className="mt-1.5 mb-6">
        {data.here ? `${groups(data.here)} here now.` : "Nobody is here right now."}{" "}
        {data.due ? <b>{f.moneyShort(data.due)} to collect today.</b> : data.here + data.toArrive > 0 ? <b>Everything is collected for today.</b> : null}
      </p>

      {data.attention.length > 0 && (
        <section aria-labelledby="attention-title" className="mb-8 rounded-card bg-sun-soft p-5">
          <h2 id="attention-title">Needs attention</h2>
          <p>Money came in for these, but they aren&apos;t confirmed. Check each one, then refund or book again.</p>
          <ul className="mt-3 divide-y divide-ink/15">
            {data.attention.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <Link href={`/admin/bookings/${b.id}`} className="font-bold underline underline-offset-4">
                    {b.customerName}, {b.referenceCode}
                  </Link>
                  <p>{b.reason}</p>
                </div>
                <StatusBadge status={b.status} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {places.length > 0 && (
        <ul aria-label="Places right now" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {places.map((p) => (
            <PlaceBoard
              key={p.id}
              name={p.name}
              bookings={items.bookings.filter((b) => b.resourceId === p.id)}
              blocked={items.blocks.find((b) => b.startAt <= now && (b.resourceId === null || b.resourceId === p.id))}
              // Tonight is the thing most often still for sale; otherwise whatever starts next.
              open={open.filter((o) => o.resourceId === p.id).toSorted((a, b) => Number(halfOfMinute(b.startMinute) === "night") - Number(halfOfMinute(a.startMinute) === "night"))[0]}
              now={now}
              when={(at) => (localDateOf(at, f.tz) === today ? `today at ${f.time(at)}` : f.when(at))}
              time={f.time}
            />
          ))}
        </ul>
      )}

      <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-16">
        <section aria-labelledby="moves-title">
          <h2 id="moves-title" className="mb-4">
            Arriving and leaving
          </h2>
          {data.moves.length === 0 ? (
            <Empty>No arrivals or departures today.</Empty>
          ) : (
            <ul>
              {data.moves.map(({ kind, at, booking: b }) => {
                const arrives = kind === "arrives";
                return (
                  <li
                    key={`${b.id}-${kind}`}
                    className={cn(
                      "grid grid-cols-[4.9rem_minmax(0,1fr)] gap-x-4 gap-y-2 border-t border-line py-4 sm:grid-cols-[6.2rem_minmax(0,1fr)_auto] sm:items-center",
                      at < now && !(arrives && b.balance) && "text-ink-muted",
                    )}
                  >
                    <span className="num text-[1.0625rem] sm:text-xl">{f.time(at)}</span>
                    <div>
                      <p>
                        <b>{arrives ? "Arrives" : "Leaves"}:</b>{" "}
                        <Link href={`/admin/bookings/${b.id}`} className="underline underline-offset-4">
                          {b.customerName}
                        </Link>
                      </p>
                      <p>
                        {b.offeringName}, {b.resourceName}, {guests(b.guestCount)}
                      </p>
                      {arrives && b.customerNotes && <p className="text-ink-muted">“{b.customerNotes}”</p>}
                    </div>
                    {arrives && (
                      <div className="col-start-2 justify-self-start sm:col-start-3">
                        {b.balance ? (
                          <ActionButton
                            action={recordCashAction.bind(null, b.id, b.balance)}
                            label={`Record ${f.moneyShort(b.balance, b.currency)} cash`}
                            variant="primary"
                            confirm={{
                              title: `Record ${f.money(b.balance, b.currency)} in cash?`,
                              description: `This settles the balance for ${b.customerName}. For another amount or method, open the booking.`,
                              confirmLabel: "Record it",
                              danger: false,
                            }}
                          />
                        ) : (
                          <Badge tone="success">Paid</Badge>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="space-y-10">
          <section aria-labelledby="waiting-title">
            <h2 id="waiting-title" className="mb-4">
              Waiting for a deposit
            </h2>
            {data.waiting.length === 0 ? (
              <Empty>No one owes a deposit.</Empty>
            ) : (
              <ul>
                {data.waiting.map((b) => (
                  <Row key={b.id} booking={b} detail={`${b.offeringName}, ${f.date(b.startAt)}`}>
                    {b.holdExpiresAt ? (
                      <span className="num">
                        <HoldTimer expiresAt={b.holdExpiresAt.toISOString()} />
                      </span>
                    ) : (
                      <span className="text-ink-muted">No limit</span>
                    )}
                  </Row>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="upcoming-title">
            <h2 id="upcoming-title" className="mb-4">
              Coming up
            </h2>
            {data.upcoming.length === 0 ? (
              <Empty>Nothing confirmed after today.</Empty>
            ) : (
              <ul>
                {data.upcoming.map((b) => (
                  <Row key={b.id} booking={b} detail={`${b.offeringName}, ${guests(b.guestCount)}`}>
                    {f.date(b.startAt)}
                  </Row>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

/** One place, at a glance: who is in it, or that it's empty, and what comes next. */
function PlaceBoard({
  name,
  bookings,
  blocked,
  open,
  now,
  when,
  time,
}: {
  name: string;
  bookings: CalendarBooking[];
  blocked?: { reason: string | null };
  open?: OpenStay;
  now: Date;
  when: (at: Date) => string;
  time: (at: Date) => string;
}) {
  const here = bookings.find((b) => b.status === "CONFIRMED" && b.startAt <= now);
  const next = bookings.find((b) => b.startAt > now);
  return (
    <li className={cn("flex min-h-44 flex-col rounded-card p-5", here ? "on-navy bg-brand text-brand-contrast" : blocked ? "bg-surface-muted" : "bg-water")}>
      <p className="font-bold">{name}</p>
      {here ? (
        <>
          <p className="mt-1 text-2xl leading-tight font-bold tracking-tight">
            <Link href={`/admin/bookings/${here.id}`} className="hover:underline">
              {here.customerName}
            </Link>
          </p>
          <p>
            {guests(here.guestCount)}, leaving at {time(here.endAt)}
          </p>
        </>
      ) : (
        <>
          <p className="mt-1 text-2xl leading-tight font-bold tracking-tight">{blocked ? "Blocked" : "Empty now"}</p>
          {blocked?.reason && <p>{blocked.reason}</p>}
          {!blocked &&
            (open ? (
              <p>
                <Link href={`/admin/bookings/new?${new URLSearchParams({ offering: open.offeringId, date: open.date, place: open.resourceId })}`} className="underline underline-offset-4">
                  {open.name} is open at {open.total}
                </Link>
              </p>
            ) : (
              next ? null : <p>Nothing else today</p>
            ))}
        </>
      )}
      {next && (
        <p className="mt-auto pt-4">
          Next:{" "}
          <Link href={`/admin/bookings/${next.id}`} className="font-bold underline underline-offset-4">
            {next.customerName}
          </Link>
          , {when(next.startAt)}
        </p>
      )}
    </li>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="border-t border-line py-4 text-ink-muted">{children}</p>;

function Row({ booking, detail, children }: { booking: { id: string; customerName: string }; detail: string; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-t border-line py-3.5">
      <div className="min-w-0">
        <Link href={`/admin/bookings/${booking.id}`} className="font-bold underline underline-offset-4">
          {booking.customerName}
        </Link>
        <p>{detail}</p>
      </div>
      <div className="text-right">{children}</div>
    </li>
  );
}

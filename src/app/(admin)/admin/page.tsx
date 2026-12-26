import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/admin/action-button";
import { HoldTimer } from "@/components/admin/hold-timer";
import { ChartScroll, LaneChart } from "@/components/admin/lanes";
import { StatusBadge } from "@/components/admin/status-badge";
import { cn, cssVars } from "@/components/ui";
import { addMinutes, zonedToUtc } from "@/lib/dates";
import { CHART_MINUTES, CHART_START_MINUTE, chartDate, dayMarks } from "@/lib/day-chart";
import { formatLocalDate } from "@/lib/display";
import { recordCashAction } from "@/server/actions/admin/bookings";
import { calendarItems } from "@/server/data/admin-bookings";
import { listOfferings, listResources } from "@/server/data/admin-catalog";
import { todayData } from "@/server/data/reports";
import { requireArea } from "@/server/session";
import { adminFormat } from "./_shared/format";

export const metadata: Metadata = { title: "Today", robots: { index: false } };

const groups = (n: number) => (n === 1 ? "1 group is" : `${n} groups are`);

export default async function TodayPage() {
  await requireArea("dashboard");
  const now = new Date();
  const [f, resources, offerings] = await Promise.all([adminFormat(), listResources(), listOfferings()]);
  const places = resources.filter((r) => r.isActive);
  // Overnight stays need the whole night and the next morning; a court or salon closes by midnight.
  const nights = offerings.some((o) => o.isActive && o.mode === "WINDOW");
  const minutes = nights ? CHART_MINUTES : 18 * 60;
  const from = zonedToUtc(chartDate(now, f.tz), CHART_START_MINUTE, f.tz);
  const to = addMinutes(from, minutes);
  const [data, items] = await Promise.all([todayData(now, f.settings), calendarItems(from, to)]);

  return (
    <div>
      <h1 className="text-[2.125rem] md:text-[2.75rem]">{formatLocalDate(data.today, f.locale)}</h1>
      <p className="mt-1.5 mb-6 text-lg">
        {data.here ? `${groups(data.here)} here now.` : "Nobody is here right now."}{" "}
        {data.due ? (
          <>
            <b>{f.moneyShort(data.due)}</b> to collect today.
          </>
        ) : data.here + data.toArrive > 0 ? (
          "Everything due today is paid."
        ) : null}
      </p>

      {data.attention.length > 0 && (
        <section aria-labelledby="attention-title" className="mb-8 rounded-card border border-warning/50 bg-warning-soft p-5">
          <h2 id="attention-title" className="text-2xl">
            Needs attention
          </h2>
          <p>Money came in for these, but they aren&apos;t confirmed. Check each one, then refund or book again.</p>
          <ul className="mt-3 divide-y divide-warning/30">
            {data.attention.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <Link href={`/admin/bookings/${b.id}`} className="font-semibold underline underline-offset-4">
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
        <ChartScroll label="Today, place by place">
          <div className="lanes min-w-[46rem]">
            <div className="lane-names" aria-hidden="true">
              {places.map((p) => (
                <span key={p.id}>{p.name}</span>
              ))}
            </div>
            <LaneChart
              places={places}
              bookings={items.bookings}
              blocks={items.blocks}
              from={from}
              to={to}
              now={now}
              timeZone={f.tz}
              locale={f.locale}
              className="sky"
              skyWidth={nights ? undefined : `${(CHART_MINUTES / minutes) * 100}% 100%`}
              label="Bookings today"
            />
            <div className="day-labels col-start-2" aria-hidden="true">
              {dayMarks(f.locale, minutes / 60).map((m) => (
                <span key={m.at} style={cssVars({ s: m.at })}>
                  {m.label}
                </span>
              ))}
            </div>
          </div>
        </ChartScroll>
      )}

      <div className="mt-10 grid gap-10 xl:grid-cols-[1.4fr_1fr] xl:gap-14">
        <section aria-labelledby="moves-title">
          <h2 id="moves-title" className="text-[1.75rem]">
            Arriving and leaving
          </h2>
          {data.moves.length === 0 ? (
            <Empty>No arrivals or departures today.</Empty>
          ) : (
            <ul className="mt-4 border-b border-line">
              {data.moves.map(({ kind, at, booking: b }) => (
                <li key={`${b.id}-${kind}`} className={cn("grid grid-cols-[5.25rem_1fr] gap-x-3 border-t border-line py-3.5", at < now && "text-ink-muted")}>
                  <span className="num text-lg leading-6">{f.time(at)}</span>
                  <div>
                    <p>
                      <Link href={`/admin/bookings/${b.id}`} className="font-semibold underline-offset-4 hover:underline">
                        {kind === "arrives" ? "Arrives" : "Leaves"}: {b.customerName}
                      </Link>
                    </p>
                    <p>
                      {b.guestCount} {b.guestCount === 1 ? "guest" : "guests"}, {b.resourceName}
                    </p>
                    {kind === "arrives" && b.customerNotes && <p className="text-ink-muted">{b.customerNotes}</p>}
                    {kind === "arrives" &&
                      (b.balance ? (
                        <div className="mt-2">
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
                        </div>
                      ) : (
                        <p className="text-ink-muted">Paid in full</p>
                      ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-10">
          <section aria-labelledby="waiting-title">
            <h2 id="waiting-title" className="text-[1.75rem]">
              Waiting for a deposit
            </h2>
            {data.waiting.length === 0 ? (
              <Empty>Nobody is waiting to pay.</Empty>
            ) : (
              <ul className="mt-4 border-b border-line">
                {data.waiting.map((b) => (
                  <Row key={b.id} booking={b} detail={`${b.offeringName}, ${f.date(b.startAt)}`}>
                    <span className="num text-lg text-warning">{b.holdExpiresAt ? <HoldTimer expiresAt={b.holdExpiresAt.toISOString()} /> : "No limit"}</span>
                  </Row>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="upcoming-title">
            <h2 id="upcoming-title" className="text-[1.75rem]">
              Coming up
            </h2>
            {data.upcoming.length === 0 ? (
              <Empty>Nothing confirmed after today.</Empty>
            ) : (
              <ul className="mt-4 border-b border-line">
                {data.upcoming.map((b) => (
                  <Row key={b.id} booking={b} detail={`${b.offeringName}, ${b.guestCount} ${b.guestCount === 1 ? "guest" : "guests"}`}>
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

const Empty = ({ children }: { children: React.ReactNode }) => <p className="mt-4 border-y border-line py-3.5 text-ink-muted">{children}</p>;

function Row({ booking, detail, children }: { booking: { id: string; customerName: string }; detail: string; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[6.5rem_1fr] gap-x-3 border-t border-line py-3.5">
      <span>{children}</span>
      <div className="min-w-0">
        <Link href={`/admin/bookings/${booking.id}`} className="font-semibold underline underline-offset-4">
          {booking.customerName}
        </Link>
        <p>{detail}</p>
      </div>
    </li>
  );
}

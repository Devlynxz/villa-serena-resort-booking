import type { Metadata } from "next";
import { SOURCE_LABEL, STATUS_LABEL, methodLabel } from "@/components/admin/status-badge";
import { Input, buttonStyles, cn, cssVars } from "@/components/ui";
import { BOOKING_SOURCES, BOOKING_STATUSES } from "@/lib/booking-status";
import { eachDate, localDateOf } from "@/lib/dates";
import { formatLocalDate, formatMonth } from "@/lib/display";
import { monthReport } from "@/server/data/reports";
import { requireArea } from "@/server/session";
import { adminFormat } from "../_shared/format";

export const metadata: Metadata = { title: "Money", robots: { index: false } };

type Search = Promise<{ month?: string | string[] }>;

export default async function ReportsPage({ searchParams }: { searchParams: Search }) {
  await requireArea("reports");
  const f = await adminFormat();
  const param = (await searchParams).month;
  const current = localDateOf(new Date(), f.tz).slice(0, 7);
  const month = typeof param === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(param) ? param : current;
  const report = await monthReport(month, f.settings);
  const days = eachDate(report.first, report.last);
  const paidOn = new Map(report.collected.byDay.map((d) => [d.date, d.total]));
  const best = report.collected.byDay.reduce((a, b) => (Number(b.total) > Number(a.total) ? b : a), { date: report.first, total: "0" });
  const most = Number(best.total) || 1;
  const topPackage = Math.max(1, ...report.offerings.map((o) => Number(o.booked)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>{formatMonth(month, f.locale)}</h1>
          <p className="text-ink-muted">Bookings that start this month, and money received during it.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <form className="flex items-end gap-2">
            <label className="space-y-1">
              <span className="text-sm font-semibold">Month</span>
              <Input type="month" name="month" defaultValue={month} />
            </label>
            <button type="submit" className={buttonStyles({ variant: "secondary" })}>
              Show
            </button>
          </form>
          <a href={`/api/admin/reports/export?month=${month}`} className={buttonStyles()} download>
            Download CSV
          </a>
        </div>
      </div>

      <dl className="flex flex-wrap gap-x-16 gap-y-5">
        {[
          [`Received, in ${report.collected.count} ${report.collected.count === 1 ? "payment" : "payments"}`, f.moneyShort(report.collected.total)],
          ["Worth of bookings", f.moneyShort(report.booked)],
          ["Time booked", `${Math.round(report.occupancy.rate * 100)}%`],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className="num text-[2rem] leading-tight">{value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="days-title">
        <h2 id="days-title">
          Money received each day
        </h2>
        {report.collected.byDay.length === 0 ? (
          <p className="mt-4 border-y border-line py-3.5 text-ink-muted">No payments this month.</p>
        ) : (
          <>
            <div className="mt-8 flex h-44 items-stretch gap-0.5 border-b-[1.5px] border-ink md:h-56 md:gap-1" aria-hidden="true">
              {days.map((day) => {
                const amount = paidOn.get(day);
                return (
                  <div key={day} className="group relative flex min-w-0 flex-1 items-end justify-center hover:bg-surface-muted">
                    {amount && <i className="block w-full rounded-t-[3px] bg-brand" style={{ height: `${(Number(amount) / most) * 100}%` }} />}
                    <span
                      className={cn(
                        "pointer-events-none absolute -top-6 z-1 hidden rounded bg-navy px-2 py-0.5 text-sm whitespace-nowrap text-white group-hover:block",
                        Number(day.slice(8)) <= 5 ? "left-0" : Number(day.slice(8)) > days.length - 5 && "right-0",
                      )}
                    >
                      {formatLocalDate(day, f.locale, "short")}: {f.moneyShort(amount ?? "0")}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-1.5 flex justify-between text-sm text-ink-muted" aria-hidden="true">
              <span>{formatLocalDate(report.first, f.locale, "short")}</span>
              <span>{formatLocalDate(report.last, f.locale, "short")}</span>
            </div>
            <p className="mt-2">
              The best day was {formatLocalDate(best.date, f.locale, "short")}, with <b>{f.moneyShort(best.total)}</b>.
            </p>
            <details className="mt-1">
              <summary className="inline-flex min-h-10 cursor-pointer items-center font-semibold text-brand-ink underline underline-offset-4">See the amounts</summary>
              <dl className="max-w-sm">
                {report.collected.byDay.map((d) => (
                  <Line key={d.date} label={formatLocalDate(d.date, f.locale, "short")} value={f.money(d.total)} />
                ))}
              </dl>
            </details>
          </>
        )}
      </section>

      <div className="grid gap-x-14 gap-y-10 pt-4 lg:grid-cols-2">
        <section aria-labelledby="packages-title">
          <h2 id="packages-title" className="mb-4">
            By stay
          </h2>
          {report.offerings.length === 0 && <p className="border-y border-line py-3.5 text-ink-muted">No confirmed bookings this month.</p>}
          <ul className="space-y-4">
            {report.offerings.map((o) => (
              <Bar key={o.name} label={o.name} detail={`${f.moneyShort(o.booked)} from ${o.count} ${o.count === 1 ? "booking" : "bookings"}`} share={Number(o.booked) / topPackage} />
            ))}
          </ul>
        </section>
        <section aria-labelledby="places-title">
          <h2 id="places-title" className="mb-4">
            Days with an arrival
          </h2>
          {report.daysInUse.length === 0 && <p className="border-y border-line py-3.5 text-ink-muted">No arrivals this month.</p>}
          <ul className="space-y-4">
            {report.daysInUse.map((p) => (
              <Bar key={p.name} label={p.name} detail={`${p.days} of ${days.length} days`} share={p.days / days.length} />
            ))}
          </ul>
        </section>
        <section aria-labelledby="methods-title">
          <h2 id="methods-title" className="mb-2">
            How they paid
          </h2>
          {report.collected.byMethod.length === 0 ? (
            <p className="border-y border-line py-3.5 text-ink-muted">No payments this month.</p>
          ) : (
            <dl>
              {report.collected.byMethod.map((m) => (
                <Line key={m.method} label={`${methodLabel(m.method)} (${m.count})`} value={f.money(m.total)} />
              ))}
            </dl>
          )}
        </section>
        <section aria-labelledby="bookings-title">
          <h2 id="bookings-title" className="mb-2">
            All {report.totalBookings} bookings
          </h2>
          <dl>
            {BOOKING_STATUSES.map((s) => (
              <Line key={s} label={STATUS_LABEL[s]} value={String(report.byStatus[s] ?? 0)} />
            ))}
          </dl>
          <h3 className="mt-6 mb-2 text-xl">How they booked</h3>
          <dl>
            {BOOKING_SOURCES.map((s) => (
              <Line key={s} label={SOURCE_LABEL[s]} value={String(report.bySource[s] ?? 0)} />
            ))}
          </dl>
          <p className="mt-2 text-sm text-ink-muted">Cancelled, expired and unpaid bookings aren&apos;t counted here.</p>
        </section>
      </div>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2.5">
      <dt>{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

function Bar({ label, detail, share }: { label: string; detail: string; share: number }) {
  return (
    <li>
      <div className="mb-1 flex flex-wrap justify-between gap-x-4">
        <b>{label}</b>
        <span>{detail}</span>
      </div>
      <div className="meter" aria-hidden="true">
        <i style={cssVars({ v: share })} />
      </div>
    </li>
  );
}

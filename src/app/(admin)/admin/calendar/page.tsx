import type { Metadata } from "next";
import Link from "next/link";
import { ChartScroll, LaneChart } from "@/components/admin/lanes";
import { STATUS_LABEL } from "@/components/admin/status-badge";
import { buttonStyles, cn } from "@/components/ui";
import { type LocalDate, addDays, eachDate, isValidLocalDate, localDateOf, weekdayOf, zonedToUtc } from "@/lib/dates";
import { type BarState, barState } from "@/lib/day-chart";
import { formatLocalDate, formatMonth } from "@/lib/display";
import { calendarItems } from "@/server/data/admin-bookings";
import { listResources } from "@/server/data/admin-catalog";
import { openCounts } from "@/server/data/availability";
import { monthBounds } from "@/server/data/reports";
import { requireArea } from "@/server/session";
import { adminFormat } from "../_shared/format";

export const metadata: Metadata = { title: "Calendar", robots: { index: false } };

type Search = Promise<Record<string, string | string[] | undefined>>;
type Format = Awaited<ReturnType<typeof adminFormat>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
const calendarHref = (view: "week" | "month", date?: LocalDate) => `/admin/calendar?${new URLSearchParams({ view, ...(date ? { date } : {}) })}`;

export default async function CalendarPage({ searchParams }: { searchParams: Search }) {
  await requireArea("calendar");
  const params = await searchParams;
  const f = await adminFormat();
  const now = new Date();
  const today = localDateOf(now, f.tz);
  const asked = one(params.date);
  const date = asked && isValidLocalDate(asked) ? asked : undefined;
  return one(params.view) === "month" ? <Month date={date ?? today} today={today} now={now} f={f} /> : <Week date={date} today={today} now={now} f={f} />;
}

/** Seven days from `date`. Without one, from yesterday, so last night's guests are still in view. */
async function Week({ date, today, now, f }: { date?: LocalDate; today: LocalDate; now: Date; f: Format }) {
  const first = date ?? addDays(today, -1);
  const last = addDays(first, 6);
  const days = eachDate(first, last);
  const from = zonedToUtc(first, 0, f.tz);
  const to = zonedToUtc(addDays(last, 1), 0, f.tz);
  const [resources, items, open] = await Promise.all([listResources(), calendarItems(from, to), openCounts(first, last, { now })]);
  const places = resources.filter((r) => r.isActive);

  return (
    <div>
      <Header
        title="Calendar"
        detail={`${formatLocalDate(first, f.locale, "short")} to ${formatLocalDate(last, f.locale, "short")}. Each bar runs from arrival to departure.`}
        view="week"
        date={date}
        earlier={calendarHref("week", addDays(first, -7))}
        later={calendarHref("week", addDays(first, 7))}
      />
      {places.length === 0 ? (
        <p className="border-y border-line py-3.5 text-ink-muted">Add a place first, then its bookings show here.</p>
      ) : (
        <>
          <ChartScroll label="One week, place by place">
            <div className="lanes min-w-[46rem]">
              <DayHeads days={days} today={today} locale={f.locale} />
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
                className="tape"
                label="Bookings this week"
              />
            </div>
          </ChartScroll>
          <Legend nights />
        </>
      )}

      {open.length > 0 && (
        <section aria-labelledby="open-title" className="mt-10">
          <h2 id="open-title" className="text-[1.75rem]">
            Still open
          </h2>
          <p className="mb-4 text-ink-muted">What you can offer a caller. Choose one to start the booking.</p>
          <ChartScroll label="Still open, by package and day">
            <table className="w-full min-w-[46rem] table-fixed border-collapse">
              <thead>
                <tr>
                  <th scope="col" className="w-32 text-left">
                    <span className="sr-only">Package</span>
                  </th>
                  {days.map((day) => (
                    <th key={day} scope="col" className="pb-2 text-center text-[0.9375rem] font-normal text-ink-muted">
                      {formatLocalDate(day, f.locale, "short")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {open.map((o) => (
                  <tr key={o.offeringId} className="border-t border-line last:border-b">
                    <th scope="row" className="sticky left-0 z-1 bg-bg py-2 pr-2 text-left text-[0.9375rem] leading-tight font-semibold">
                      {o.name}
                    </th>
                    {o.days.map((d) => (
                      <td key={d.date} className="p-1 text-center">
                        {d.open ? (
                          <Link
                            href={`/admin/bookings/new?${new URLSearchParams({ offering: o.offeringId, date: d.date })}`}
                            className="flex min-h-11 items-center justify-center rounded-control bg-brand-soft font-semibold text-brand-ink hover:underline"
                          >
                            {d.open} open
                            <span className="sr-only">
                              , {o.name}, {formatLocalDate(d.date, f.locale, "short")}
                            </span>
                          </Link>
                        ) : (
                          <span className="flex min-h-11 items-center justify-center text-ink-muted">{d.open === 0 ? "Full" : "Past"}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </ChartScroll>
        </section>
      )}
    </div>
  );
}

function DayHeads({ days, today, locale }: { days: LocalDate[]; today: LocalDate; locale: string }) {
  return (
    <>
      <span className="sticky left-0 z-3 bg-bg" />
      <ol className="grid grid-cols-7 pb-2 text-center text-[0.9375rem]" aria-label="Days">
        {days.map((day) => (
          <li key={day} aria-current={day === today ? "date" : undefined} className={cn(day === today ? "font-semibold text-danger" : "text-ink-muted")}>
            {new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`))}
            <b className="num block text-xl leading-tight text-ink">{Number(day.slice(8))}</b>
          </li>
        ))}
      </ol>
    </>
  );
}

const MARK: Record<BarState, string> = {
  ahead: "bg-brand text-brand-contrast",
  here: "bg-brand text-brand-contrast",
  waiting: "bg-warning-soft text-ink",
  past: "bg-[var(--past)] text-ink",
};

/** Arrivals by day. A day opens its week; on a wider screen each booking opens too. */
async function Month({ date, today, now, f }: { date: LocalDate; today: LocalDate; now: Date; f: Format }) {
  const month = date.slice(0, 7);
  const bounds = monthBounds(month);
  const days = eachDate(addDays(bounds.first, -weekdayOf(bounds.first)), addDays(bounds.last, 6 - weekdayOf(bounds.last)));
  const { bookings, blocks } = await calendarItems(zonedToUtc(days[0]!, 0, f.tz), zonedToUtc(addDays(days.at(-1)!, 1), 0, f.tz));

  const byDay = new Map<LocalDate, typeof bookings>();
  for (const b of bookings) {
    const day = localDateOf(b.startAt, f.tz);
    byDay.set(day, [...(byDay.get(day) ?? []), b]);
  }
  const blockedOn = (day: LocalDate) => blocks.filter((b) => b.startAt < zonedToUtc(addDays(day, 1), 0, f.tz) && b.endAt > zonedToUtc(day, 0, f.tz));

  return (
    <div>
      <Header
        title={formatMonth(month, f.locale)}
        detail="Each mark is a group arriving that day. Choose a day to open its week."
        view="month"
        date={date}
        earlier={calendarHref("month", `${addDays(bounds.first, -1).slice(0, 7)}-01`)}
        later={calendarHref("month", addDays(bounds.last, 1))}
      />
      <div className="grid grid-cols-7 text-center text-[0.9375rem] text-ink-muted" aria-hidden="true">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <span key={d} className="pb-2">
            {d}
          </span>
        ))}
      </div>
      <ul className="grid grid-cols-7 border-t border-l border-line">
        {days.map((day) => {
          const items = byDay.get(day) ?? [];
          const closed = blockedOn(day);
          return (
            <li key={day} className={cn("relative min-h-16 min-w-0 border-r border-b border-line p-1 hover:bg-surface-muted md:min-h-28 md:p-1.5", day.slice(0, 7) !== month && "bg-surface-muted/60")}>
              <Link
                href={calendarHref("week", day)}
                aria-current={day === today ? "date" : undefined}
                aria-label={`${formatLocalDate(day, f.locale)}, ${items.length} arriving${closed.length ? ", blocked" : ""}`}
                className={cn("num flex size-7 items-center justify-center rounded-full text-lg after:absolute after:inset-0", day === today && "bg-now text-white", day.slice(0, 7) !== month && day !== today && "text-ink-muted")}
              >
                {Number(day.slice(8))}
              </Link>
              <div className="mt-1 flex flex-wrap gap-1 md:hidden" aria-hidden="true">
                {items.map((b) => (
                  <i key={b.id} className={cn("size-2.5 rounded-full", MARK[barState(b, now)], b.status === "PENDING_PAYMENT" && "ring-1 ring-warning")} />
                ))}
                {closed.length > 0 && <i className="blocked-fill h-2.5 w-full rounded-sm" />}
              </div>
              <ul className="mt-1 hidden space-y-1 text-[0.8125rem] md:block">
                {items.slice(0, 4).map((b) => (
                  <li key={b.id}>
                    <Link
                      href={`/admin/bookings/${b.id}`}
                      title={`${b.customerName}, ${b.offeringName}, ${f.time(b.startAt)}. ${STATUS_LABEL[b.status]}`}
                      className={cn("relative z-1 block truncate rounded px-1.5 py-0.5 hover:underline", MARK[barState(b, now)])}
                    >
                      {b.customerName}
                    </Link>
                  </li>
                ))}
                {items.length > 4 && (
                  <li>
                    <Link href={`/admin/bookings?from=${day}&to=${day}`} className="relative z-1 font-semibold text-brand-ink underline underline-offset-2">
                      {items.length - 4} more
                    </Link>
                  </li>
                )}
                {closed.map((b) => (
                  <li key={b.id} className="blocked-fill truncate rounded px-1.5 py-0.5" title={b.reason ?? undefined}>
                    {b.reason || "Blocked"}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
      <Legend />
    </div>
  );
}

function Header({ title, detail, view, date, earlier, later }: { title: string; detail: string; view: "week" | "month"; date?: LocalDate; earlier: string; later: string }) {
  const small = buttonStyles({ variant: "secondary", size: "sm", className: "max-sm:px-2.5" });
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[2.125rem] md:text-[2.75rem]">{title}</h1>
        <p className="text-ink-muted">{detail}</p>
      </div>
      <nav aria-label="Calendar" className="flex flex-wrap gap-2">
        {(["week", "month"] as const).map((v) => (
          <Link key={v} href={calendarHref(v, date)} aria-current={v === view ? "page" : undefined} className={buttonStyles({ variant: v === view ? "primary" : "ghost", size: "sm", className: "max-sm:px-2.5" })}>
            {v === "week" ? "Week" : "Month"}
          </Link>
        ))}
        <Link href={earlier} className={small}>
          Earlier
        </Link>
        <Link href={calendarHref(view)} className={small}>
          Today
        </Link>
        <Link href={later} className={small}>
          Later
        </Link>
      </nav>
    </div>
  );
}

function Legend({ nights = false }: { nights?: boolean }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem] text-ink-muted">
      {[
        ["bg-brand", "Confirmed"],
        ["bg-warning-soft ring-1 ring-warning", "Waiting for deposit"],
        ["bg-[var(--past)]", "Finished"],
        ["blocked-fill", "Blocked"],
        ...(nights ? [["bg-[var(--tape-night)] ring-1 ring-line-strong", "Night"]] : []),
      ].map(([fill, label]) => (
        <li key={label} className="flex items-center gap-2">
          <i aria-hidden="true" className={cn("size-3.5 rounded-sm", fill)} />
          {label}
        </li>
      ))}
    </ul>
  );
}

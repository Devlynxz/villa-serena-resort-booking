import type { Metadata } from "next";
import Link from "next/link";
import { STATUS_LABEL } from "@/components/admin/status-badge";
import { buttonStyles, cn, cssVars } from "@/components/ui";
import { type LocalDate, addDays, eachDate, isValidLocalDate, weekdayOf, zonedToUtc } from "@/lib/dates";
import { HALVES, type Half, halfOfMinute, halfSpan, overlaps, staffDate } from "@/lib/day-halves";
import { formatLocalDate, formatMonth } from "@/lib/display";
import { type CalendarBooking, calendarItems } from "@/server/data/admin-bookings";
import { listOfferings, listResources } from "@/server/data/admin-catalog";
import { type OpenStay, openStays } from "@/server/data/availability";
import { monthBounds } from "@/server/data/reports";
import { requireArea } from "@/server/session";
import { adminFormat } from "../_shared/format";

export const metadata: Metadata = { title: "Calendar", robots: { index: false } };

type Search = Promise<Record<string, string | string[] | undefined>>;
type Format = Awaited<ReturnType<typeof adminFormat>>;
type View = "week" | "month";
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
const calendarHref = (view: View, date?: LocalDate) => `/admin/calendar?${new URLSearchParams({ view, ...(date ? { date } : {}) })}`;

export default async function CalendarPage({ searchParams }: { searchParams: Search }) {
  await requireArea("calendar");
  const params = await searchParams;
  const f = await adminFormat();
  const now = new Date();
  const today = staffDate(now, f.tz);
  const asked = one(params.date);
  const date = asked && isValidLocalDate(asked) ? asked : undefined;
  const props = { date: date ?? today, asked: date, today, now, f };
  return one(params.view) === "month" ? <Month {...props} /> : <Week {...props} />;
}

type ViewProps = { date: LocalDate; asked?: LocalDate; today: LocalDate; now: Date; f: Format };

/** What fills one half of one day at one place. */
type Cell =
  | { kind: "booked"; bookings: CalendarBooking[] }
  | { kind: "open"; stay: OpenStay }
  | { kind: "none"; label: string; detail?: string | null };

async function loadCells(days: LocalDate[], now: Date, f: Format) {
  const first = days[0]!;
  const last = days.at(-1)!;
  const [resources, offerings, items, open] = await Promise.all([
    listResources(),
    listOfferings(),
    calendarItems(zonedToUtc(first, 0, f.tz), zonedToUtc(addDays(last, 2), 0, f.tz), { now }),
    openStays(first, last, { now, locale: f.locale }),
  ]);
  const active = offerings.filter((o) => o.isActive);
  const stays = new Map<string, OpenStay>();
  for (const stay of open) {
    // The first package listed wins: a day tour, not the 22 hours that also start that day.
    const key = `${stay.resourceId} ${stay.date} ${halfOfMinute(stay.startMinute)}`;
    if (!stays.has(key)) stays.set(key, stay);
  }

  const cell = (placeId: string, date: LocalDate, half: Half): Cell => {
    const span = halfSpan(date, half, f.tz);
    const bookings = items.bookings.filter((b) => b.resourceId === placeId && overlaps(b, span));
    if (bookings.length > 0) return { kind: "booked", bookings };
    const stay = stays.get(`${placeId} ${date} ${half}`);
    if (stay) return { kind: "open", stay };
    const block = items.blocks.find((b) => (b.resourceId === null || b.resourceId === placeId) && overlaps(b, span));
    if (block) return { kind: "none", label: "Blocked", detail: block.reason };
    if (span.startAt <= now) return { kind: "none", label: "Past" };
    const here = active.filter((o) => o.resources.some((r) => r.id === placeId));
    if (here.some((o) => o.mode === "SLOT")) return { kind: "none", label: "Nothing booked" };
    return { kind: "none", label: here.some((o) => halfOfMinute(o.startMinute!) === half) ? "Not free" : "Not offered" };
  };
  return { places: resources.filter((r) => r.isActive), cell };
}

/** Seven days from `date`. */
async function Week({ date: first, asked, today, now, f }: ViewProps) {
  const days = eachDate(first, addDays(first, 6));
  const { places, cell } = await loadCells(days, now, f);
  const dayMonth = (d: LocalDate) => new Intl.DateTimeFormat(f.locale, { month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  const box = "block min-w-0 flex-1 rounded px-2 py-1.5 text-[0.9375rem] leading-tight";

  return (
    <div>
      <Header
        title={`${dayMonth(first)} to ${dayMonth(days[6]!)}`}
        detail="Top half of each day is daytime, bottom half is night. Choose an open one to add a booking."
        view="week"
        date={asked}
        earlier={calendarHref("week", addDays(first, -7))}
        later={calendarHref("week", addDays(first, 7))}
      />
      {places.length === 0 ? (
        <NoPlaces />
      ) : (
        <div role="region" aria-label="Week, place by place" tabIndex={0} className="relative -mx-1 overflow-x-auto p-1">
          <table className="w-full min-w-[56rem] table-fixed border-separate border-spacing-[5px] md:min-w-[60rem]">
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-2 w-24 bg-surface md:w-32">
                  <span className="sr-only">Place</span>
                </th>
                {days.map((day) => (
                  <th key={day} scope="col" aria-current={day === today ? "date" : undefined} className={cn("rounded px-2 py-1 text-left leading-tight font-normal", day === today && "bg-sun")}>
                    {new Intl.DateTimeFormat(f.locale, { weekday: "short", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`))}
                    <span className="num block text-2xl leading-tight">{Number(day.slice(8))}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {places.map((p) => (
                <tr key={p.id}>
                  <th scope="row" className="sticky left-0 z-2 bg-surface pr-1 text-left leading-tight">
                    {p.name}
                    {p.capacity && <span className="block text-[0.9375rem] font-normal text-ink-muted">Up to {p.capacity}</span>}
                  </th>
                  {days.map((day) => (
                    // A set height, so the two halves can share it however little they hold.
                    <td key={day} className="h-32 p-0 align-top">
                      <div className="flex h-full flex-col gap-0.5">
                        {HALVES.map((half) => {
                          const c = cell(p.id, day, half);
                          const part = half === "day" ? "Daytime" : "Night";
                          if (c.kind === "open") {
                            const query = new URLSearchParams({ offering: c.stay.offeringId, date: day, place: p.id });
                            return (
                              <Link
                                key={half}
                                href={`/admin/bookings/new?${query}`}
                                aria-label={`Add ${c.stay.name} at ${p.name}, ${formatLocalDate(day, f.locale)}, ${c.stay.total}`}
                                className={cn(box, "bg-water text-brand-ink hover:shadow-[inset_0_0_0_3px_var(--ink)]")}
                              >
                                <b className="block">{half === "day" ? "Day open" : "Night open"}</b>
                                {c.stay.total}
                              </Link>
                            );
                          }
                          if (c.kind === "none") {
                            return (
                              <div key={half} title={c.detail ?? undefined} className={cn(box, "bg-surface-muted text-ink-muted")}>
                                <span className="sr-only">{part}: </span>
                                {c.detail ? <b className="block">{c.label}</b> : c.label}
                                {c.detail && <span className="line-clamp-2">{c.detail}</span>}
                              </div>
                            );
                          }
                          return c.bookings.map((b) => (
                            <Link
                              key={`${half}-${b.id}`}
                              href={`/admin/bookings/${b.id}`}
                              title={`${b.customerName}, ${b.offeringName}, ${f.range(b.startAt, b.endAt)}. ${STATUS_LABEL[b.status]}`}
                              className={cn(box, "hover:shadow-[inset_0_0_0_3px_var(--ink)]", b.status === "PENDING_PAYMENT" ? "bg-sun" : "bg-brand text-brand-contrast")}
                            >
                              <span className="sr-only">
                                {part}, {STATUS_LABEL[b.status]}:{" "}
                              </span>
                              <b className="block truncate">{b.customerName}</b>
                              <span className="line-clamp-2">
                                {b.startAt < halfSpan(day, half, f.tz).startAt ? `${b.offeringName}, continues` : `${b.offeringName}, ${b.guestCount}`}
                              </span>
                            </Link>
                          ));
                        })}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Legend />
    </div>
  );
}

/** Every place in every half of the month, as blocks of color. A day opens its week. */
async function Month({ date, asked, today, now, f }: ViewProps) {
  const month = date.slice(0, 7);
  const bounds = monthBounds(month);
  const days = eachDate(bounds.first, bounds.last);
  const { places, cell } = await loadCells(days, now, f);
  const names = places.map((p) => p.name).join(", ");

  return (
    <div>
      <Header
        title={formatMonth(month, f.locale)}
        detail={`In each day: ${names || "your places"}. Daytime on top, night below.`}
        view="month"
        date={asked}
        earlier={calendarHref("month", `${addDays(bounds.first, -1).slice(0, 7)}-01`)}
        later={calendarHref("month", addDays(bounds.last, 1))}
      />
      {places.length === 0 ? (
        <NoPlaces />
      ) : (
        <>
          <div className="grid grid-cols-7 gap-[3px] text-[0.9375rem] text-ink-muted md:gap-[5px]" aria-hidden="true">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <span key={d} className="px-1.5 pb-1.5">
                {d}
              </span>
            ))}
          </div>
          <ul className="grid grid-cols-7 gap-[3px] md:gap-[5px]">
            {days.map((day, i) => {
              const cells = HALVES.flatMap((half) => places.map((p) => ({ key: `${half}-${p.id}`, ...cell(p.id, day, half) })));
              const count = (kind: Cell["kind"]) => cells.filter((c) => c.kind === kind).length;
              return (
                <li key={day} style={i === 0 ? { gridColumnStart: weekdayOf(day) + 1 } : undefined}>
                  <Link
                    href={calendarHref("week", day)}
                    aria-current={day === today ? "date" : undefined}
                    aria-label={`${formatLocalDate(day, f.locale)}: ${count("booked")} booked, ${count("open")} open`}
                    className="block h-full min-h-16 rounded p-1 shadow-[inset_0_0_0_1.5px_var(--line)] hover:shadow-[inset_0_0_0_2.5px_var(--ink)] md:min-h-26 md:p-1.5"
                  >
                    <span className={cn("num rounded-sm", day === today && "bg-sun px-1.5")}>{Number(day.slice(8))}</span>
                    <span className="mt-1 grid gap-0.5 md:gap-[3px] [grid-template-columns:repeat(var(--n),minmax(0,1fr))]" style={cssVars({ n: places.length })}>
                      {cells.map((c) => (
                        <i key={c.key} className={cn("h-3.5 rounded-sm md:h-[1.625rem]", FILL[fillOf(c)])} />
                      ))}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <Legend />
    </div>
  );
}

const FILL = {
  open: "bg-[color-mix(in_oklab,var(--bright)_38%,white)]",
  booked: "bg-brand",
  waiting: "bg-sun",
  none: "bg-line",
} as const;
const fillOf = (c: Cell): keyof typeof FILL => (c.kind === "booked" && c.bookings.every((b) => b.status === "PENDING_PAYMENT") ? "waiting" : c.kind);

const NoPlaces = () => (
  <p className="border-t border-line py-4 text-ink-muted">
    <Link href="/admin/resources/new" className="font-bold text-ink underline underline-offset-4">
      Add a place
    </Link>{" "}
    first, then its bookings show here.
  </p>
);

function Header({ title, detail, view, date, earlier, later }: { title: string; detail: string; view: View; date?: LocalDate; earlier: string; later: string }) {
  const arrow = buttonStyles({ variant: "secondary", size: "sm", className: "w-11 text-xl max-sm:w-10" });
  return (
    <div className="mb-6 flex flex-wrap items-end gap-x-3 gap-y-4">
      <div className="w-full lg:mr-auto lg:w-auto">
        <h1>{title}</h1>
        <p className="mt-1 text-ink-muted">{detail}</p>
      </div>
      <nav aria-label="Calendar" className="flex flex-wrap gap-1.5 sm:gap-2">
        <span className="flex overflow-hidden rounded-control border-[1.5px] border-ink">
          {(["week", "month"] as const).map((v) => (
            <Link
              key={v}
              href={calendarHref(v, date)}
              aria-current={v === view ? "page" : undefined}
              className={cn("flex min-h-[2.6rem] items-center px-2.5 font-bold sm:px-4", v === view ? "bg-brand text-brand-contrast" : "hover:bg-shallow")}
            >
              {v === "week" ? "Week" : "Month"}
            </Link>
          ))}
        </span>
        <Link href={earlier} aria-label="Earlier" className={arrow}>
          ‹
        </Link>
        <Link href={calendarHref(view)} className={buttonStyles({ variant: "secondary", size: "sm", className: "max-sm:px-3" })}>
          Today
        </Link>
        <Link href={later} aria-label="Later" className={arrow}>
          ›
        </Link>
      </nav>
    </div>
  );
}

function Legend() {
  return (
    <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem] text-ink-muted">
      {(
        [
          ["open", "Open"],
          ["booked", "Booked"],
          ["waiting", "Waiting for deposit"],
          ["none", "Past, blocked or not free"],
        ] as const
      ).map(([fill, label]) => (
        <li key={fill} className="flex items-center gap-2">
          <i aria-hidden="true" className={cn("size-4 rounded-sm", FILL[fill])} />
          {label}
        </li>
      ))}
    </ul>
  );
}

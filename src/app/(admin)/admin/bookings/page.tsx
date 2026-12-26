import type { Metadata } from "next";
import Link from "next/link";
import { SOURCE_LABEL, STATUS_LABEL, StatusBadge } from "@/components/admin/status-badge";
import { Input, Select, buttonStyles, cn } from "@/components/ui";
import { BOOKING_SOURCES, BOOKING_STATUSES, type BookingSource, type BookingStatus } from "@/lib/booking-status";
import { isValidLocalDate } from "@/lib/dates";
import { listBookings } from "@/server/data/admin-bookings";
import { requireArea } from "@/server/session";
import { adminFormat } from "../_shared/format";

export const metadata: Metadata = { title: "Bookings", robots: { index: false } };

type Search = Promise<Record<string, string | string[] | undefined>>;
/** Shared by the heading and the rows; stacked on phones. */
const COLUMNS = "md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.6fr)_11.5rem_6rem_7rem] md:gap-x-4";
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

export default async function BookingsPage({ searchParams }: { searchParams: Search }) {
  await requireArea("bookings");
  const params = await searchParams;
  const f = await adminFormat();

  // Filters come from the URL, so they're shareable and survive reloads. Unknown values are ignored.
  const status = BOOKING_STATUSES.includes(one(params.status) as BookingStatus) ? (one(params.status) as BookingStatus) : undefined;
  const source = BOOKING_SOURCES.includes(one(params.source) as BookingSource) ? (one(params.source) as BookingSource) : undefined;
  const from = one(params.from) && isValidLocalDate(one(params.from)!) ? one(params.from) : undefined;
  const to = one(params.to) && isValidLocalDate(one(params.to)!) ? one(params.to) : undefined;
  const q = one(params.q)?.slice(0, 100);
  const page = Math.max(1, Number(one(params.page)) || 1);

  const filtered = Boolean(status || source || from || to || q);
  const result = await listBookings({ status, source, from, to, q, page }, f.tz);
  const pageHref = (p: number) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries({ status, source, from, to, q })) if (v) next.set(k, v);
    next.set("page", String(p));
    return `/admin/bookings?${next}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>Bookings</h1>
          <p className="text-ink-muted">
            {result.total} {result.total === 1 ? "booking" : "bookings"}
            {filtered && (
              <>
                {" found. "}
                <Link href="/admin/bookings" className="font-semibold text-brand-ink underline underline-offset-4">
                  Show all
                </Link>
              </>
            )}
          </p>
        </div>
        <Link href="/admin/bookings/new" className={buttonStyles()}>
          Add a booking
        </Link>
      </div>

      <form role="search" className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem_auto]">
          <label>
            <span className="sr-only">Search bookings</span>
            <Input type="search" name="q" defaultValue={q} placeholder="Name, code, email or phone" />
          </label>
          <label>
            <span className="sr-only">Status</span>
            <Select name="status" defaultValue={status ?? ""}>
              <option value="">Every status</option>
              {BOOKING_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </Select>
          </label>
          <button type="submit" className={buttonStyles({ variant: "secondary" })}>
            Search
          </button>
        </div>
        <details open={Boolean(source || from || to)}>
          <summary className="inline-flex min-h-10 cursor-pointer items-center font-semibold text-brand-ink underline underline-offset-4">Dates and how they booked</summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="font-semibold">Arriving from</span>
              <Input type="date" name="from" defaultValue={from} />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Arriving until</span>
              <Input type="date" name="to" defaultValue={to} />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">How they booked</span>
              <Select name="source" defaultValue={source ?? ""}>
                <option value="">Any way</option>
                {BOOKING_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {SOURCE_LABEL[s]}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        </details>
      </form>

      {result.rows.length === 0 ? (
        <p className="border-y border-line py-6">
          {filtered ? "No bookings match. Try a different name or code." : "No bookings yet. They show here as soon as someone books."}
        </p>
      ) : (
        <div>
          <div className={cn(COLUMNS, "hidden border-b-[1.5px] border-ink pb-2 text-[0.9375rem] font-semibold text-ink-muted md:grid")} aria-hidden="true">
            <span>Guest</span>
            <span>Stay</span>
            <span>Status</span>
            <span>Booked by</span>
            <span className="text-right">Paid</span>
          </div>
          <ul>
            {result.rows.map((b) => (
              <li key={b.id} className="border-b border-line">
                <Link href={`/admin/bookings/${b.id}`} className={cn(COLUMNS, "group grid gap-y-1 py-3.5 leading-snug hover:bg-shallow")}>
                  <span className="min-w-0">
                    <b className="block truncate underline underline-offset-4 group-hover:decoration-2">{b.customerName}</b>
                    <span className="text-[0.9375rem] text-ink-muted">{b.referenceCode}</span>
                  </span>
                  <span className="min-w-0">
                    {f.date(b.startAt)}, {b.offeringName}
                    <span className="block text-[0.9375rem] text-ink-muted">
                      {b.resourceName}, {b.guestCount} {b.guestCount === 1 ? "guest" : "guests"}
                    </span>
                  </span>
                  <span>
                    <StatusBadge status={b.status} />
                  </span>
                  <span className="hidden md:block">{SOURCE_LABEL[b.source]}</span>
                  <span className="md:text-right">
                    <b>{f.moneyShort(b.amountPaid, b.currency)}</b> <span className="text-[0.9375rem] text-ink-muted md:block">of {f.moneyShort(b.totalAmount, b.currency)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {result.pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className={buttonStyles({ variant: "secondary", size: "sm" })}>
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-ink-muted tabular-nums">
            Page {result.page} of {result.pages}
          </span>
          {page < result.pages ? (
            <Link href={pageHref(page + 1)} className={buttonStyles({ variant: "secondary", size: "sm" })}>
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}

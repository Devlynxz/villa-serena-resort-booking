import type { Metadata } from "next";
import Link from "next/link";
import { SOURCE_LABEL, STATUS_LABEL, StatusBadge } from "@/components/admin/status-badge";
import { Input, Select, buttonStyles } from "@/components/ui";
import { BOOKING_SOURCES, BOOKING_STATUSES, type BookingSource, type BookingStatus } from "@/lib/booking-status";
import { isValidLocalDate } from "@/lib/dates";
import { listBookings } from "@/server/data/admin-bookings";
import { requireArea } from "@/server/session";
import { adminFormat } from "../_shared/format";

export const metadata: Metadata = { title: "Bookings", robots: { index: false } };

type Search = Promise<Record<string, string | string[] | undefined>>;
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
          <h1 className="text-[2.125rem] md:text-[2.75rem]">Bookings</h1>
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
              <span className="text-sm font-semibold">Arriving from</span>
              <Input type="date" name="from" defaultValue={from} />
            </label>
            <label className="space-y-1">
              <span className="text-sm font-semibold">Arriving until</span>
              <Input type="date" name="to" defaultValue={to} />
            </label>
            <label className="space-y-1">
              <span className="text-sm font-semibold">How they booked</span>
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
        <ul className="border-b border-line">
          {result.rows.map((b) => (
            <li key={b.id}>
              <Link
                href={`/admin/bookings/${b.id}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 border-t border-line py-3.5 hover:bg-surface-muted md:grid-cols-[7.5rem_minmax(0,1.2fr)_minmax(0,1.3fr)_8rem_10.5rem] md:items-center md:px-2"
              >
                <span className="num order-2 text-right md:order-none md:text-left">
                  {b.referenceCode}
                  <span className="block font-sans text-sm font-normal text-ink-muted">{SOURCE_LABEL[b.source]}</span>
                </span>
                <span className="order-1 min-w-0 md:order-none">
                  <b className="block truncate">{b.customerName}</b>
                  <span className="block truncate text-sm text-ink-muted">{b.customerEmail}</span>
                </span>
                <span className="order-3 min-w-0 md:order-none">
                  {b.offeringName}, {f.when(b.startAt)}
                  <span className="block text-sm text-ink-muted">
                    {b.resourceName}, {b.guestCount} {b.guestCount === 1 ? "guest" : "guests"}
                  </span>
                </span>
                <span className="order-4 text-right">
                  {f.money(b.amountPaid, b.currency)}
                  <span className="block text-sm text-ink-muted">of {f.money(b.totalAmount, b.currency)}</span>
                </span>
                <span className="order-5 md:order-none">
                  <StatusBadge status={b.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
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

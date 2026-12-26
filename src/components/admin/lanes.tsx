import Link from "next/link";
import { NowLine } from "@/components/now";
import { cn, cssVars } from "@/components/ui";
import type { BookingStatus } from "@/lib/booking-status";
import { barState, rangePosition } from "@/lib/day-chart";
import { STATUS_LABEL } from "./status-badge";

export type LaneBooking = {
  id: string;
  resourceId: string;
  status: BookingStatus;
  startAt: Date;
  endAt: Date;
  customerName: string;
  guestCount: number;
  offeringName: string;
};
export type LaneBlock = { id: string; resourceId: string | null; startAt: Date; endAt: Date; reason: string | null };

/** A row per place, with every booking and block drawn where it falls between `from` and `to`. */
export function LaneChart({
  places,
  bookings,
  blocks,
  from,
  to,
  now,
  timeZone,
  locale,
  className,
  skyWidth,
  label,
}: {
  places: Array<{ id: string; name: string }>;
  bookings: LaneBooking[];
  blocks: LaneBlock[];
  from: Date;
  to: Date;
  now: Date;
  timeZone: string;
  locale: string;
  className: "sky" | "tape";
  /** Sky only: how much of the 30-hour sky this range covers, e.g. "166.7% 100%". */
  skyWidth?: string;
  label: string;
}) {
  const row = new Map(places.map((p, i) => [p.id, i]));
  const compact = className === "tape";
  return (
    <ul
      aria-label={label}
      className={cn("lane-chart", className)}
      style={{ ...cssVars({ n: places.length }), ...(skyWidth ? { backgroundSize: skyWidth } : {}) }}
    >
      {blocks.flatMap((block) => {
        const at = rangePosition(block, from, to);
        if (!at) return [];
        return places
          .filter((p) => block.resourceId === null || block.resourceId === p.id)
          .map((p) => (
            <li key={`${block.id}-${p.id}`} className="lane-bar" data-state="blocked" title={block.reason ?? "Blocked"} style={cssVars({ i: row.get(p.id)!, s: at.start, e: at.end })}>
              <b>Blocked</b>
              {block.reason}
            </li>
          ));
      })}
      {bookings.map((b) => {
        const at = rangePosition(b, from, to);
        const i = row.get(b.resourceId);
        if (!at || i === undefined) return null;
        const guests = `${b.guestCount} ${b.guestCount === 1 ? "guest" : "guests"}`;
        // Too narrow for a name: say how many are coming, and leave the rest to the title and screen readers.
        const narrow = at.end - at.start < (compact ? 0.1 : 0.25);
        const full = `${b.customerName}, ${b.offeringName}, ${guests}. ${STATUS_LABEL[b.status]}`;
        return (
          <li key={b.id}>
            <Link
              href={`/admin/bookings/${b.id}`}
              className="lane-bar"
              data-state={barState(b, now)}
              title={full}
              style={cssVars({ i, s: at.start, e: at.end })}
            >
              <span className="sr-only">{full}</span>
              <b aria-hidden="true">{compact ? (narrow ? b.guestCount : b.customerName.split(" ")[0]) : b.customerName}</b>
              <span aria-hidden="true" className="block truncate">
                {narrow ? (compact ? "pax" : `${b.guestCount} pax`) : compact ? guests : `${b.offeringName}, ${guests}`}
              </span>
            </Link>
          </li>
        );
      })}
      <li aria-hidden="true" className="contents">
        <NowLine timeZone={timeZone} locale={locale} from={from.toISOString()} to={to.toISOString()} label={!compact} />
      </li>
    </ul>
  );
}

/** Wide charts scroll sideways inside their own frame, never the page. */
export function ChartScroll({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="relative -mx-5 overflow-x-auto px-5 md:-mx-8 md:px-8 lg:mx-0 lg:px-0">
      {children}
    </div>
  );
}

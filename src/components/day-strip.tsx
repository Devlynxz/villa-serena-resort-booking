import { cssVars } from "@/components/ui";
import { localMinuteOf } from "@/lib/dates";
import { dayMarks, dayPosition } from "@/lib/day-chart";

/** One stay on its day, from the same chart as the home page. Always shown beside the dates in words. */
export function DayStrip({ startAt, endAt, label, timeZone, locale, className }: { startAt: Date; endAt: Date; label: string; timeZone: string; locale: string; className?: string }) {
  const minutes = (endAt.getTime() - startAt.getTime()) / 60_000;
  const { start, end } = dayPosition(localMinuteOf(startAt, timeZone), minutes);
  return (
    <div className={className} aria-hidden="true">
      <div className="sky day-strip">
        <b className="anim-grow" style={cssVars({ s: start, e: end })}>
          {label}
        </b>
      </div>
      <div className="day-labels">
        {dayMarks(locale).map((m) => (
          <span key={m.at} style={cssVars({ s: m.at })}>
            {m.label}
          </span>
        ))}
      </div>
    </div>
  );
}

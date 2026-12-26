"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { NowLine } from "@/components/now";
import { Photo, buttonStyles, cssVars } from "@/components/ui";
import { type Position, assignRows } from "@/lib/day-chart";

export type DayStay = {
  slug: string;
  name: string;
  schedule: string;
  description: string | null;
  guests: string;
  photo: string | null;
  position: Position;
  /** Short price for the bar, then one row per kind of day. */
  price: string;
  prices: Array<{ days: string; price: string }>;
  nextDates: Array<{ date: string; label: string }>;
};

/** The day from 6 AM to noon tomorrow with each stay drawn where it falls. Picking one shows it below. */
export function DayChart({
  stays,
  marks,
  timeZone,
  locale,
}: {
  stays: DayStay[];
  marks: Array<{ at: number; label: string }>;
  timeZone: string;
  locale: string;
}) {
  // Open on the evening stay if there is one: it's the one that crosses the most of the sky.
  const [picked, setPicked] = useState(() => (stays.find((s) => s.position.start > 0.4) ?? stays[0]!).slug);
  const chosenRef = useRef<HTMLDivElement>(null);
  const stay = stays.find((s) => s.slug === picked)!;
  const { rows, count } = assignRows(stays.map((s) => s.position));

  const pick = (slug: string) => {
    setPicked(slug);
    // On a phone the details are below the fold of the chart.
    if (window.innerWidth < 768) {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() => chosenRef.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth" }));
    }
  };

  return (
    <>
      <div className="day mx-auto max-w-6xl px-5 md:px-8">
        {/* On a phone the hours run down the left; from 768px the sky comes first and they sit under it. */}
        <div className="sky order-2" style={cssVars({ n: count })} role="group" aria-label="Stays through the day">
          <i className="day-sun" style={cssVars({ s: 0.05 })} aria-hidden="true" />
          <i className="day-sun" style={cssVars({ s: 0.85 })} aria-hidden="true" />
          <Water />
          {stays.map((s, i) => (
            <button
              key={s.slug}
              type="button"
              className="day-stay"
              aria-pressed={s.slug === picked}
              aria-label={`${s.name}, ${s.schedule}, ${s.price}`}
              onClick={() => pick(s.slug)}
              style={cssVars({ s: s.position.start, e: s.position.end, i: rows[i]! })}
            >
              <b>{s.name}</b>
              <span className="num">{s.price}</span>
            </button>
          ))}
          <NowLine timeZone={timeZone} locale={locale} />
        </div>
        <div className="day-hours order-1" aria-hidden="true">
          {marks.map((m) => (
            <span key={m.at} style={cssVars({ s: m.at })}>
              {m.label}
            </span>
          ))}
        </div>
      </div>

      <div ref={chosenRef} aria-live="polite" className="mx-auto max-w-6xl scroll-mt-4 px-5 pt-10 md:px-8">
        <div key={stay.slug} className="anim-rise grid gap-6 md:grid-cols-[19rem_1fr] md:items-center md:gap-14">
          {stay.photo && <Photo src={stay.photo} alt="" className="arch w-full max-w-72 justify-self-center md:max-w-none" />}
          <div className={stay.photo ? undefined : "md:col-span-2"}>
            <h3 className="text-3xl md:text-[2.5rem]">{stay.name}</h3>
            <p className="mt-1 text-lg">{stay.schedule}</p>
            <dl className="my-5 flex flex-wrap gap-x-10 gap-y-3">
              {stay.prices.map((p) => (
                <div key={p.days}>
                  <dt className="text-ink-muted">{p.days}</dt>
                  <dd className="num text-3xl">{p.price}</dd>
                </div>
              ))}
            </dl>
            <p className="max-w-prose text-ink-muted">{[stay.description, stay.guests].filter(Boolean).join(" ")}</p>
            {stay.nextDates.length > 0 ? (
              <>
                <p className="mt-5 font-semibold">Next open dates</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {stay.nextDates.map((d) => (
                    <li key={d.date}>
                      <Link href={`/book?offering=${stay.slug}&date=${d.date}`} className={buttonStyles({ variant: "secondary" })}>
                        {d.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-5 font-semibold">Fully booked for the next few weeks.</p>
            )}
            <Link href={`/book?offering=${stay.slug}`} className={buttonStyles({ size: "lg", className: "mt-6" })}>
              Book {stay.name}
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}

function Water() {
  const id = useId();
  return (
    <svg className="day-water" viewBox="0 0 1320 52" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id={id} width="60" height="52" patternUnits="userSpaceOnUse">
          <path d="M0 10Q15 0 30 10T60 10V52H0Z" className="fill-brand" />
          <path d="M0 30Q15 20 30 30T60 30" fill="none" stroke="#fff" strokeWidth="4" />
        </pattern>
      </defs>
      <rect className="anim-drift" y="2" width="1440" height="50" fill={`url(#${id})`} />
    </svg>
  );
}

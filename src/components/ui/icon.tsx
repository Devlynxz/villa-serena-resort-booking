import type { SVGProps } from "react";
import type { AmenityIcon } from "@/lib/amenity-icon";
import { cn } from "./cn";

/*
 * Reserva's own icon set: a 24-unit grid, one 1.75 stroke, rounded ends. No fills, so they
 * take the text colour wherever they sit. Decorative by default (aria-hidden); pass a
 * `label` when an icon stands alone without visible text.
 */

const PATHS = {
  // Places and contact
  pin: (
    <>
      <path d="M12 21s-6.5-6.2-6.5-11.5a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21Z" />
      <path d="M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
    </>
  ),
  phone: <path d="M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.1 6.1l1.4-2.3L20 15.5V19a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1Z" />,
  mail: (
    <>
      <path d="M3.5 5.5h17v13h-17z" />
      <path d="m3.5 6 8.5 7 8.5-7" />
    </>
  ),

  // Time and booking
  clock: (
    <>
      <path d="M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17Z" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  calendar: (
    <>
      <path d="M4 5.5h16v15H4z" />
      <path d="M4 10h16M8.5 3v4M15.5 3v4" />
    </>
  ),
  users: (
    <>
      <path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" />
      <path d="M2.5 20v-1.5A4.5 4.5 0 0 1 7 14h4a4.5 4.5 0 0 1 4.5 4.5V20" />
      <path d="M16 4.3a3.5 3.5 0 0 1 0 6.4M18.5 14.2a4.5 4.5 0 0 1 3 4.3V20" />
    </>
  ),
  ticket: (
    <>
      <path d="M3.5 6.5h17V10a2 2 0 0 0 0 4v3.5h-17V14a2 2 0 0 0 0-4Z" />
      <path d="M14.5 6.5v11" strokeDasharray="1.5 2" />
    </>
  ),
  tag: (
    <>
      <path d="M3.5 3.5h8l9 9-8 8-9-9z" />
      <path d="M8 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" />
    </>
  ),
  plus: <path d="M12 4.5v15M4.5 12h15" />,
  list: <path d="M8.5 6.5h12M8.5 12h12M8.5 17.5h12M3.5 6.5h1.5M3.5 12h1.5M3.5 17.5h1.5" />,
  grid: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  percent: (
    <>
      <path d="m5.5 18.5 13-13" />
      <path d="M7 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM17 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
    </>
  ),
  block: (
    <>
      <path d="M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17Z" />
      <path d="m6 6 12 12" />
    </>
  ),
  chart: <path d="M3.5 20.5h17M6 20.5v-6M10.5 20.5V9M15 20.5v-8M19.5 20.5V4.5" />,
  gear: (
    <>
      <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
      <path d="M10.3 3.5h3.4l.6 2.4 1.7 1 2.4-.7 1.7 3-1.8 1.7v2l1.8 1.7-1.7 3-2.4-.7-1.7 1-.6 2.4h-3.4l-.6-2.4-1.7-1-2.4.7-1.7-3 1.8-1.7v-2L3.9 9.2l1.7-3 2.4.7 1.7-1Z" />
    </>
  ),
  door: (
    <>
      <path d="M5.5 20.5v-17h11v17M3 20.5h18" />
      <path d="M13 12.5v-1" />
    </>
  ),
  photo: (
    <>
      <path d="M3.5 5h17v14h-17z" />
      <path d="m3.5 16 5-5 4 4 2.5-2.5 5.5 5.5" />
      <path d="M15.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />
    </>
  ),
  arrowRight: <path d="M4.5 12h15M13.5 6l6 6-6 6" />,

  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  sun: (
    <>
      <path d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
      <path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />,

  // Amenities (see lib/amenity-icon.ts)
  wifi: (
    <>
      <path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0" />
      <path d="M12 19.5v.01" strokeWidth="2.5" />
    </>
  ),
  cup: (
    <>
      <path d="M4.5 8.5h12V15a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5Z" />
      <path d="M16.5 10.5h1.5a2.5 2.5 0 0 1 0 5h-1.6M8.5 3v2.5M12.5 3v2.5" />
    </>
  ),
  snow: <path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5M9 4.5l3 2.5 3-2.5M9 19.5l3-2.5 3 2.5" />,
  card: (
    <>
      <path d="M2.5 5.5h19v13h-19z" />
      <path d="M2.5 9.5h19M6 15h4" />
    </>
  ),
  car: (
    <>
      <path d="M3.5 16.5v-4l2-5.5h13l2 5.5v4z" />
      <path d="M3.5 12.5h17M6 16.5v2.5M18 16.5v2.5M7 14.5h1M16 14.5h1" />
    </>
  ),
  waves: <path d="M2.5 8c2.4 0 2.4-1.5 4.75-1.5S9.6 8 12 8s2.4-1.5 4.75-1.5S19.1 8 21.5 8M2.5 13c2.4 0 2.4-1.5 4.75-1.5S9.6 13 12 13s2.4-1.5 4.75-1.5S19.1 13 21.5 13M2.5 18c2.4 0 2.4-1.5 4.75-1.5S9.6 18 12 18s2.4-1.5 4.75-1.5S19.1 18 21.5 18" />,
  drop: <path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3Z" />,
  utensils: <path d="M6.5 3v7.5M4 3v5.5a2.5 2.5 0 0 0 5 0V3M6.5 10.5v10.5M17 21V3c-2.5 1.5-3.5 4-3.5 7v3.5H17" />,
  music: (
    <>
      <path d="M9 17.5v-12l11-2v12" />
      <path d="M6.5 20a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM17.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
    </>
  ),
  bed: <path d="M2.5 19.5v-14M2.5 15.5h19v4M21.5 15.5V12a2.5 2.5 0 0 0-2.5-2.5h-8.5v6M6.5 12.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />,
  paddle: (
    <>
      <path d="M6.5 3h7a2 2 0 0 1 2 2v6.5a4.5 4.5 0 0 1-4.5 4.5H9a4.5 4.5 0 0 1-4.5-4.5V5a2 2 0 0 1 2-2Z" />
      <path d="M10 16v5" />
      <path d="M19 19.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />
    </>
  ),
  lock: (
    <>
      <path d="M4.5 10.5h15v10h-15z" />
      <path d="M8 10.5V7a4 4 0 0 1 8 0v3.5M12 14.5v2" />
    </>
  ),
  check: <path d="m4.5 12.5 4.5 4.5L19.5 6.5" />,
} as const;

export type IconName = keyof typeof PATHS | AmenityIcon;

export function Icon({
  name,
  label,
  className,
  ...props
}: { name: IconName; label?: string } & Omit<SVGProps<SVGSVGElement>, "children">) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("size-5 shrink-0", className)}
      {...props}
    >
      {PATHS[name]}
    </svg>
  );
}

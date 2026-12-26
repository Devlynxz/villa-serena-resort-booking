import "server-only";
import type { BlockSpan, BookingHorizon, BusySpan } from "@/lib/availability";
import { type LocalDate, addDays, eachDate, zonedToUtc } from "@/lib/dates";
import { freeSlots } from "@/lib/slots";
import { windowAvailability } from "@/lib/windows";
import { findBookableOffering, loadHours } from "./catalog";
import { db } from "./db";
import { getSettings } from "./settings";

/**
 * Everything the public site learns about the schedule. By design it has exactly three
 * fields: nothing about who booked, how many, or why a time is unavailable.
 */
export type PublicOption = { resourceId: string; startAt: Date; endAt: Date };

export type PublicAvailability = { mode: "WINDOW" | "SLOT"; options: PublicOption[] };

/** Active bookings and blocks around two business-local dates. A hold that ran out counts as free. */
async function loadTaken(resourceIds: string[], from: LocalDate, to: LocalDate, { now, timeZone }: { now: Date; timeZone: string }) {
  // Wide enough for windows that start the day before `from` or end two days after `to`.
  const rangeStart = zonedToUtc(addDays(from, -1), 0, timeZone);
  const rangeEnd = zonedToUtc(addDays(to, 2), 0, timeZone);
  const [busy, blocked]: [BusySpan[], BlockSpan[]] = await Promise.all([
    db.booking.findMany({
      where: {
        resourceId: { in: resourceIds },
        startAt: { lt: rangeEnd },
        occupiedUntil: { gt: rangeStart },
        OR: [
          { status: "CONFIRMED" },
          { status: "PENDING_PAYMENT", OR: [{ holdExpiresAt: null }, { holdExpiresAt: { gt: now } }] },
        ],
      },
      // Only what's needed to compute overlaps — never names, emails or notes.
      select: { resourceId: true, startAt: true, occupiedUntil: true },
    }),
    db.blockedPeriod.findMany({
      where: {
        OR: [{ resourceId: { in: resourceIds } }, { resourceId: null }],
        startAt: { lt: rangeEnd },
        endAt: { gt: rangeStart },
      },
      select: { resourceId: true, startAt: true, endAt: true },
    }),
  ]);
  return { busy, blocked };
}

/**
 * Bookable options for an offering between two business-local dates (inclusive).
 * Mirrors the database rules: active bookings (stale holds count as free), buffers,
 * blocked periods, lead time and max advance days.
 */
export async function getPublicAvailability(
  query: { offeringSlug: string; from: LocalDate; to: LocalDate },
  options: { now?: Date } = {},
): Promise<PublicAvailability | null> {
  const now = options.now ?? new Date();
  const [settings, offering] = await Promise.all([getSettings(), findBookableOffering({ slug: query.offeringSlug })]);
  if (!offering) return null;

  const tz = settings.timezone;
  const horizon: BookingHorizon = { now, timeZone: tz, leadTimeMin: settings.leadTimeMin, maxAdvanceDays: settings.maxAdvanceDays };
  const resourceIds = offering.resourceIds;
  const { busy, blocked } = await loadTaken(resourceIds, query.from, query.to, { now, timeZone: tz });
  const dates = eachDate(query.from, query.to);

  if (offering.mode === "WINDOW") {
    const days = windowAvailability({
      offering: {
        startMinute: offering.startMinute!,
        endMinute: offering.endMinute!,
        endsNextDay: offering.endsNextDay,
        bufferMin: offering.bufferMin,
      },
      dates,
      resourceIds,
      busy,
      blocked,
      horizon,
    });
    return {
      mode: "WINDOW",
      options: days.flatMap((day) => day.freeResourceIds.map((resourceId) => ({ resourceId, startAt: day.startAt, endAt: day.endAt }))),
    };
  }

  const hours = await loadHours(resourceIds);
  const slotOffering = { durationMin: offering.durationMin!, slotStepMin: offering.slotStepMin!, bufferMin: offering.bufferMin };
  return {
    mode: "SLOT",
    options: dates.flatMap((date) =>
      freeSlots({ offering: slotOffering, date, resourceIds, hours, busy, blocked, horizon }).flatMap((slot) =>
        slot.freeResourceIds.map((resourceId) => ({ resourceId, startAt: slot.startAt, endAt: slot.endAt })),
      ),
    ),
  };
}

export type OpenCounts = { offeringId: string; name: string; /** `open` is null once the stay has started: too late to sell, rather than full. */ days: Array<{ date: LocalDate; open: number | null }> };

/**
 * For staff on the phone: how many places each fixed-time package can still be sold at, day
 * by day. Same rules as the website, except that staff can sell right up to the start time
 * and past the online booking horizon.
 */
export async function openCounts(from: LocalDate, to: LocalDate, options: { now?: Date } = {}): Promise<OpenCounts[]> {
  const now = options.now ?? new Date();
  const [{ timezone }, offerings] = await Promise.all([
    getSettings(),
    db.offering.findMany({
      where: { isActive: true, mode: "WINDOW", resources: { some: { isActive: true } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { resources: { where: { isActive: true }, select: { id: true } } },
    }),
  ]);
  const { busy, blocked } = await loadTaken([...new Set(offerings.flatMap((o) => o.resources.map((r) => r.id)))], from, to, { now, timeZone: timezone });
  const dates = eachDate(from, to);
  const horizon: BookingHorizon = { now, timeZone: timezone, leadTimeMin: 0, maxAdvanceDays: 36_500 };
  return offerings.map((o) => {
    const days = windowAvailability({
      offering: { startMinute: o.startMinute!, endMinute: o.endMinute!, endsNextDay: o.endsNextDay, bufferMin: o.bufferMin },
      dates,
      resourceIds: o.resources.map((r) => r.id),
      busy,
      blocked,
      horizon,
    });
    const open = new Map(days.map((d) => [d.date, d.freeResourceIds.length]));
    return { offeringId: o.id, name: o.name, days: dates.map((date) => ({ date, open: open.get(date) ?? null })) };
  });
}

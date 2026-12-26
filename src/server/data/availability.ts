import "server-only";
import type { BlockSpan, BookingHorizon, BusySpan } from "@/lib/availability";
import { type LocalDate, addDays, eachDate, zonedToUtc } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { quote } from "@/lib/pricing";
import { freeSlots } from "@/lib/slots";
import { windowAvailability } from "@/lib/windows";
import { findBookableOffering, loadHours, loadOverrides } from "./catalog";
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

/** One date's price at one place. `special` is a weekend or holiday rate. */
export type DayPrice = { resourceId: string; date: LocalDate; total: string; special: boolean };

/**
 * What each date costs for a group, for the booking calendar. Priced by the same function
 * that prices the booking, so a date never shows one amount and charges another.
 */
export async function getDayPrices(
  query: { offeringSlug: string; guests: number; from: LocalDate; to: LocalDate },
  locale: string,
): Promise<DayPrice[] | null> {
  const [settings, offering] = await Promise.all([getSettings(), findBookableOffering({ slug: query.offeringSlug })]);
  if (!offering) return null;
  const overrides = await loadOverrides(offering.id, query.from, query.to);
  const guestCount = Math.min(query.guests, offering.maxGuests);
  return offering.resourceIds.flatMap((resourceId) =>
    eachDate(query.from, query.to).map((date) => {
      const q = quote({
        offering,
        resourceId,
        date,
        guestCount,
        overrides,
        weekendDays: settings.weekendDays,
        depositPercent: settings.depositPercent,
        currency: settings.currency,
      });
      const total = formatMoney(q.total, settings.currency, locale, { wholeUnits: true });
      return { resourceId, date, total, special: q.override !== null || (q.isWeekend && offering.weekendPrice !== null) };
    }),
  );
}

export type OpenStay = { offeringId: string; name: string; resourceId: string; date: LocalDate; startMinute: number; total: string };

/**
 * For staff on the phone: every fixed-time stay that can still be sold, place by place and day
 * by day, with its price for the guests it includes. Same rules as the website, except that
 * staff can sell right up to the start time and past the online booking horizon.
 */
export async function openStays(from: LocalDate, to: LocalDate, options: { now?: Date; locale: string }): Promise<OpenStay[]> {
  const now = options.now ?? new Date();
  const [settings, offerings] = await Promise.all([
    getSettings(),
    db.offering.findMany({
      where: { isActive: true, mode: "WINDOW", resources: { some: { isActive: true } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { resources: { where: { isActive: true }, select: { id: true } } },
    }),
  ]);
  const [{ busy, blocked }, overrides] = await Promise.all([
    loadTaken([...new Set(offerings.flatMap((o) => o.resources.map((r) => r.id)))], from, to, { now, timeZone: settings.timezone }),
    Promise.all(offerings.map((o) => loadOverrides(o.id, from, to))),
  ]);
  const dates = eachDate(from, to);
  const horizon: BookingHorizon = { now, timeZone: settings.timezone, leadTimeMin: 0, maxAdvanceDays: 36_500 };
  return offerings.flatMap((o, i) => {
    const offering = { ...o, basePrice: o.basePrice.toString(), weekendPrice: o.weekendPrice?.toString() ?? null, extraGuestFee: o.extraGuestFee.toString() };
    return windowAvailability({
      offering: { startMinute: o.startMinute!, endMinute: o.endMinute!, endsNextDay: o.endsNextDay, bufferMin: o.bufferMin },
      dates,
      resourceIds: o.resources.map((r) => r.id),
      busy,
      blocked,
      horizon,
    }).flatMap(({ date, freeResourceIds }) =>
      freeResourceIds.map((resourceId) => {
        const { total } = quote({
          offering,
          resourceId,
          date,
          guestCount: o.includedGuests,
          overrides: overrides[i]!,
          weekendDays: settings.weekendDays,
          depositPercent: settings.depositPercent,
          currency: settings.currency,
        });
        return { offeringId: o.id, name: o.name, resourceId, date, startMinute: o.startMinute!, total: formatMoney(total, settings.currency, options.locale, { wholeUnits: true }) };
      }),
    );
  });
}

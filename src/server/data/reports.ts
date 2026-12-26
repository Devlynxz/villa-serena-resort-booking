import "server-only";
import { type LocalDate, addDays, localDateOf, zonedToUtc } from "@/lib/dates";
import { money, sum, toAmountString } from "@/lib/money";
import { occupancy } from "@/lib/occupancy";
import { loadHours } from "./catalog";
import { db } from "./db";

// Numbers for the staff home page and the monthly report. Money is collected-basis: what
// actually came in (payments) in the period, next to what was booked.

/** "YYYY-MM" → its first and last business-local date. */
export function monthBounds(month: string): { first: LocalDate; last: LocalDate } {
  const first = `${month}-01`;
  const [y, m] = month.split("-").map(Number) as [number, number];
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  return { first, last: addDays(`${next}-01`, -1) };
}

async function monthOccupancy(first: LocalDate, last: LocalDate, timeZone: string) {
  const from = zonedToUtc(first, 0, timeZone);
  const to = zonedToUtc(addDays(last, 1), 0, timeZone);
  const resources = await db.resource.findMany({ where: { isActive: true }, select: { id: true } });
  const resourceIds = resources.map((r) => r.id);
  const [hours, spans] = await Promise.all([
    loadHours(resourceIds),
    db.booking.findMany({
      where: { status: { in: ["CONFIRMED", "COMPLETED"] }, startAt: { lt: to }, endAt: { gt: from } },
      select: { resourceId: true, startAt: true, endAt: true },
    }),
  ]);
  return occupancy({ from: first, to: last, timeZone, resourceIds, hours, spans });
}

async function collected(from: Date, to: Date, { timezone, currency }: { timezone: string; currency: string }) {
  const payments = await db.payment.findMany({
    where: { status: "SUCCEEDED", createdAt: { gte: from, lt: to } },
    select: { amount: true, method: true, createdAt: true },
  });
  const byMethod = new Map<string, string[]>();
  const byDay = new Map<LocalDate, string[]>();
  for (const p of payments) {
    byMethod.set(p.method, [...(byMethod.get(p.method) ?? []), p.amount.toString()]);
    const day = localDateOf(p.createdAt, timezone);
    byDay.set(day, [...(byDay.get(day) ?? []), p.amount.toString()]);
  }
  return {
    total: toAmountString(sum(payments.map((p) => p.amount.toString())), currency),
    count: payments.length,
    byMethod: [...byMethod.entries()]
      .map(([method, amounts]) => ({ method, count: amounts.length, total: toAmountString(sum(amounts), currency) }))
      .sort((a, b) => a.method.localeCompare(b.method)),
    /** Only days when money came in. */
    byDay: [...byDay.entries()].map(([date, amounts]) => ({ date, total: toAmountString(sum(amounts), currency) })).sort((a, b) => a.date.localeCompare(b.date)),
  };
}

const attentionNote = /Refund needed|Not confirmed/;

/**
 * The staff home page: who is here, who arrives and leaves today, what's still owed, and
 * anything a person must sort out.
 */
export async function todayData(now: Date, settings: { timezone: string; currency: string }) {
  const tz = settings.timezone;
  const today = localDateOf(now, tz);
  const todayStart = zonedToUtc(today, 0, tz);
  const tomorrowStart = zonedToUtc(addDays(today, 1), 0, tz);

  const select = {
    id: true,
    referenceCode: true,
    status: true,
    startAt: true,
    endAt: true,
    holdExpiresAt: true,
    customerName: true,
    customerNotes: true,
    guestCount: true,
    totalAmount: true,
    amountPaid: true,
    currency: true,
    internalNotes: true,
    offering: { select: { name: true } },
    resource: { select: { name: true } },
  } as const;

  const [current, waiting, upcoming, flagged] = await Promise.all([
    // Everything that touches today, including last night's stay that leaves this morning.
    db.booking.findMany({
      where: { status: { in: ["CONFIRMED", "COMPLETED"] }, startAt: { lt: tomorrowStart }, endAt: { gte: todayStart } },
      orderBy: { startAt: "asc" },
      select,
    }),
    db.booking.findMany({
      where: { status: "PENDING_PAYMENT", endAt: { gt: now }, OR: [{ holdExpiresAt: null }, { holdExpiresAt: { gt: now } }] },
      orderBy: { startAt: "asc" },
      take: 8,
      select,
    }),
    db.booking.findMany({
      where: { status: "CONFIRMED", startAt: { gte: tomorrowStart } },
      orderBy: { startAt: "asc" },
      take: 5,
      select,
    }),
    // Money on a hold that lapsed, or a payment the webhook couldn't apply: someone must act.
    // (A cancelled booking that kept its deposit is a normal policy outcome, not listed.)
    db.booking.findMany({
      where: {
        OR: [
          { status: "EXPIRED", amountPaid: { gt: 0 } },
          { internalNotes: { contains: "Refund needed" } },
          { internalNotes: { contains: "Not confirmed" } },
        ],
      },
      orderBy: { updatedAt: "desc" },
      take: 10,
      select,
    }),
  ]);

  const owed = (b: { totalAmount: { toString(): string }; amountPaid: { toString(): string } }) => money(b.totalAmount.toString()).minus(money(b.amountPaid.toString()));
  const shape = (b: (typeof current)[number]) => {
    const balance = owed(b);
    return {
      id: b.id,
      referenceCode: b.referenceCode,
      status: b.status,
      startAt: b.startAt,
      endAt: b.endAt,
      holdExpiresAt: b.holdExpiresAt,
      customerName: b.customerName,
      customerNotes: b.customerNotes,
      guestCount: b.guestCount,
      offeringName: b.offering.name,
      resourceName: b.resource.name,
      currency: b.currency,
      /** Still to pay, or null when it's settled. */
      balance: balance.gt(0) ? toAmountString(balance, b.currency) : null,
    };
  };

  const isToday = (d: Date) => d >= todayStart && d < tomorrowStart;
  const moves = current
    .flatMap((b) => [
      ...(isToday(b.startAt) ? [{ kind: "arrives" as const, at: b.startAt, booking: shape(b) }] : []),
      ...(isToday(b.endAt) ? [{ kind: "leaves" as const, at: b.endAt, booking: shape(b) }] : []),
    ])
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const open = current.filter((b) => b.status === "CONFIRMED" && b.endAt > now);
  const due = sum(open.map((b) => owed(b)).filter((amount) => amount.gt(0)));

  return {
    today,
    here: open.filter((b) => b.startAt <= now).length,
    toArrive: open.filter((b) => b.startAt > now).length,
    /** Owed by everyone here now or arriving later today; null when nothing is. */
    due: due.gt(0) ? toAmountString(due, settings.currency) : null,
    moves,
    waiting: waiting.map(shape),
    upcoming: upcoming.map(shape),
    attention: flagged.map((b) => ({
      ...shape(b),
      reason: b.internalNotes?.split("\n").reverse().find((line) => attentionNote.test(line)) ?? `Paid while ${b.status.toLowerCase()}`,
    })),
  };
}

/** How many groups are on site and how many still arrive today. Counts only: the demo's sign-in page shows them. */
export async function groupsToday(now: Date, timeZone: string): Promise<{ here: number; toArrive: number }> {
  const tomorrow = zonedToUtc(addDays(localDateOf(now, timeZone), 1), 0, timeZone);
  const [here, toArrive] = await Promise.all([
    db.booking.count({ where: { status: "CONFIRMED", startAt: { lte: now }, endAt: { gt: now } } }),
    db.booking.count({ where: { status: "CONFIRMED", startAt: { gt: now, lt: tomorrow } } }),
  ]);
  return { here, toArrive };
}

export async function monthReport(month: string, settings: { timezone: string; currency: string }) {
  const tz = settings.timezone;
  const { first, last } = monthBounds(month);
  const from = zonedToUtc(first, 0, tz);
  const to = zonedToUtc(addDays(last, 1), 0, tz);

  const [bookings, received, occupancyResult] = await Promise.all([
    db.booking.findMany({
      where: { startAt: { gte: from, lt: to } },
      select: { status: true, source: true, startAt: true, totalAmount: true, offering: { select: { name: true } }, resource: { select: { name: true } } },
    }),
    collected(from, to, settings),
    monthOccupancy(first, last, tz),
  ]);

  const byStatus = new Map<string, number>();
  const byOffering = new Map<string, { count: number; amounts: string[] }>();
  const byPlace = new Map<string, Set<LocalDate>>();
  const bySource = new Map<string, number>();
  for (const b of bookings) {
    byStatus.set(b.status, (byStatus.get(b.status) ?? 0) + 1);
    if (b.status === "CONFIRMED" || b.status === "COMPLETED") {
      byPlace.set(b.resource.name, (byPlace.get(b.resource.name) ?? new Set()).add(localDateOf(b.startAt, tz)));
    }
    if (b.status === "CONFIRMED" || b.status === "COMPLETED" || b.status === "NO_SHOW") {
      const entry = byOffering.get(b.offering.name) ?? { count: 0, amounts: [] };
      entry.count++;
      bySource.set(b.source, (bySource.get(b.source) ?? 0) + 1);
      entry.amounts.push(b.totalAmount.toString());
      byOffering.set(b.offering.name, entry);
    }
  }
  const offerings = [...byOffering.entries()]
    .map(([name, e]) => ({ name, count: e.count, booked: toAmountString(sum(e.amounts), settings.currency) }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return {
    month,
    first,
    last,
    totalBookings: bookings.length,
    byStatus: Object.fromEntries(byStatus),
    /** Bookings that count toward the package totals, by where they came from. */
    bySource: Object.fromEntries(bySource),
    /** Days with at least one arrival, per place that had any. */
    daysInUse: [...byPlace.entries()].map(([name, days]) => ({ name, days: days.size })).sort((a, b) => b.days - a.days || a.name.localeCompare(b.name)),
    offerings,
    booked: toAmountString(sum(offerings.map((o) => o.booked)), settings.currency),
    collected: received,
    occupancy: occupancyResult,
  };
}

/** One row per booking starting in the month, for the CSV export. */
export async function exportBookings(month: string, timeZone: string) {
  const { first, last } = monthBounds(month);
  return db.booking.findMany({
    where: { startAt: { gte: zonedToUtc(first, 0, timeZone), lt: zonedToUtc(addDays(last, 1), 0, timeZone) } },
    orderBy: { startAt: "asc" },
    select: {
      referenceCode: true,
      status: true,
      source: true,
      startAt: true,
      endAt: true,
      guestCount: true,
      customerName: true,
      customerEmail: true,
      customerPhone: true,
      totalAmount: true,
      depositAmount: true,
      amountPaid: true,
      currency: true,
      createdAt: true,
      offering: { select: { name: true } },
      resource: { select: { name: true } },
    },
  });
}

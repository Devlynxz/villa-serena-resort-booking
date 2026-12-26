// Seeds the resort: `npm run db:seed`.
//
// WIPES the database first. Refuses to run with NODE_ENV=production unless
// SEED_ALLOW_RESET=true. Seeded logins use SEED_ADMIN_PASSWORD / SEED_STAFF_PASSWORD
// (required in production; demo defaults otherwise).
//
// Everything happens in one transaction: if it fails, the database keeps what it had.
// SEED_DEMO_ONLY=true (the nightly reset) also refuses any database that isn't the demo.
//
// Bookings are generated deterministically (same preset + same day → same data), priced
// with lib/pricing, and inserted through the real constraints and triggers; every status
// history is checked against lib/booking-status.

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { config } from "dotenv";
import { type BlockSpan, type BusySpan, isResourceFree } from "@/lib/availability";
import { type Actor, type BookingSource, type BookingStatus, assertTransition } from "@/lib/booking-status";
import { type LocalDate, addDays, addMinutes, isRealLocalTime, localDateOf, parseTime, weekdayOf, zonedToUtc } from "@/lib/dates";
import type { BookingSpan } from "@/lib/intervals";
import { money, sum, toAmountString } from "@/lib/money";
import { type PricingOverride, quote, toPriceBreakdown } from "@/lib/pricing";
import { generateReferenceCode } from "@/lib/reference-code";
import { type HoursRow, hoursFor, slotGrid, slotSpan } from "@/lib/slots";
import { windowSpan } from "@/lib/windows";
import { deriveAccessToken, hashAccessToken } from "../src/server/tokens";
import type { Prisma } from "../src/generated/prisma/client";
import { createPrismaClient } from "../src/server/data/client";
import { resort } from "./seeds/resort";
import { sampleGuestCount, samplePhone } from "./seeds/sample";
import type { SeedOffering, SeedPresetDefinition, SeedStay } from "./seeds/types";

config({ quiet: true });

const PRESETS: Record<string, SeedPresetDefinition> = { resort };
// Real clients seed with SEED_SAMPLE_BOOKINGS=false: catalog and accounts, no sample bookings.
const TARGET_BOOKINGS = process.env.SEED_SAMPLE_BOOKINGS === "false" ? 0 : 15;
const DAY_RANGE = { from: -20, to: 40 }; // ~60 days around today

// ─── Deterministic randomness ───────────────────────────────────────────────

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFrom(text: string): number {
  return createHash("sha256").update(text).digest().readUInt32BE(0);
}

// ─── Setup ──────────────────────────────────────────────────────────────────

function readPasswords() {
  const production = process.env.NODE_ENV === "production";
  const admin = process.env.SEED_ADMIN_PASSWORD || (production ? undefined : "reserva-admin-demo");
  const staff = process.env.SEED_STAFF_PASSWORD || (production ? undefined : "reserva-staff-demo");
  if (!admin || !staff) throw new Error("Set SEED_ADMIN_PASSWORD and SEED_STAFF_PASSWORD to seed in production.");
  if (admin.length < 12 || staff.length < 12) throw new Error("Seed passwords must be at least 12 characters.");
  return { admin, staff };
}

type Db = Prisma.TransactionClient;

/** For unattended resets: only an empty database, or one that still is this preset's demo. */
async function assertDemoDatabase(db: Db, preset: SeedPresetDefinition) {
  const settings = await db.settings.findUnique({ where: { id: 1 }, select: { businessName: true } });
  const strangers = await db.user.count({ where: { email: { notIn: [preset.users.admin.email, preset.users.staff.email] } } });
  if (strangers > 0 || (settings && settings.businessName !== preset.settings.businessName)) {
    // The log may be public, so it doesn't say whose database this is.
    throw new Error("This database isn't the demo. Nothing was changed.");
  }
}

async function wipe(db: Db) {
  await db.$executeRawUnsafe(`
    TRUNCATE booking_events, payments, bookings, blocked_periods, pricing_overrides, business_hours,
             "_OfferingToResource", offerings, resources, settings, rate_limits,
             session, account, verification, "user"
    RESTART IDENTITY CASCADE`);
}

async function createUser(db: Db, user: { name: string; email: string }, role: "ADMIN" | "STAFF", password: string) {
  const id = randomUUID();
  await db.user.create({
    data: {
      id,
      name: user.name,
      email: user.email,
      emailVerified: true,
      role,
      // Better Auth's credential account: accountId = user id, scrypt hash from better-auth/crypto.
      accounts: { create: { id: randomUUID(), accountId: id, providerId: "credential", password: await hashPassword(password) } },
    },
  });
  return id;
}

type OfferingRow = { id: string; seed: SeedOffering; resourceIds: string[] };

// ─── Booking plan ───────────────────────────────────────────────────────────

type PlannedEvent = { from: BookingStatus | null; to: BookingStatus; actor: Actor; at: Date; staff: boolean; note: string };
type PlannedPayment = { provider: "PAYMONGO" | "STRIPE" | "MANUAL"; method: string; amount: string; at: Date; staff: boolean };

function spanFor(offering: OfferingRow, resourceId: string, date: LocalDate, hours: HoursRow[], tz: string, rng: () => number): BookingSpan | null {
  const o = offering.seed;
  if (o.mode === "WINDOW") {
    const startMinute = parseTime(o.start);
    const endMinute = parseTime(o.end);
    return windowSpan({ startMinute, endMinute, endsNextDay: endMinute <= startMinute, bufferMin: o.bufferMin }, date, tz);
  }
  const slot = { durationMin: o.durationMin, slotStepMin: o.slotStepMin, bufferMin: o.bufferMin };
  const grid = slotGrid(hoursFor(resourceId, weekdayOf(date), hours), slot).filter((m) => isRealLocalTime(date, m, tz));
  if (grid.length === 0) return null; // closed that day
  return slotSpan(slot, date, grid[Math.floor(rng() * grid.length)]!, tz);
}

function planHistory(input: {
  span: BookingSpan;
  now: Date;
  rng: () => number;
  leadTimeMin: number;
  booked?: SeedStay["booked"];
}): { source: BookingSource; status: BookingStatus; events: PlannedEvent[]; createdAt: Date } | null {
  const { span, now, rng, booked } = input;
  const bookedDaysBefore = 1 + Math.floor(rng() * 20);
  const createdAt = new Date(Math.min(addMinutes(span.startAt, -bookedDaysBefore * 1440 - Math.floor(rng() * 600)).getTime(), now.getTime() - 3_600_000));
  const past = span.endAt.getTime() <= now.getTime();
  const upcoming = span.startAt.getTime() > now.getTime();
  const roll = rng();

  if (booked === "waiting-for-deposit") {
    const note = "Created (message), waiting for the deposit";
    return { source: "MESSAGE", status: "PENDING_PAYMENT", events: [{ from: null, to: "PENDING_PAYMENT", actor: "staff", at: createdAt, staff: true, note }], createdAt };
  }

  const source: BookingSource = booked
    ? "ONLINE"
    : upcoming
      ? roll < 0.75 ? "ONLINE" : "MESSAGE"
      : roll < 0.6 ? "ONLINE" : roll < 0.8 ? "WALK_IN" : "MESSAGE";
  const createdAtFinal = source === "WALK_IN" ? addMinutes(span.startAt, -30) : createdAt;
  if (createdAtFinal.getTime() > now.getTime()) return null;

  const events: PlannedEvent[] = [];
  if (source === "ONLINE") {
    events.push({ from: null, to: "PENDING_PAYMENT", actor: "customer", at: createdAtFinal, staff: false, note: "Created (online)" });
    const bookable = span.startAt.getTime() >= now.getTime() + input.leadTimeMin * 60_000;
    // A couple of fresh online bookings are still waiting on payment.
    if (!booked && upcoming && bookable && rng() < 0.2) {
      return { source, status: "PENDING_PAYMENT", events: [{ ...events[0]!, at: addMinutes(now, -2) }], createdAt: addMinutes(now, -2) };
    }
    events.push({ from: "PENDING_PAYMENT", to: "CONFIRMED", actor: "webhook", at: addMinutes(createdAtFinal, 4), staff: false, note: "Deposit paid online" });
  } else {
    events.push({ from: null, to: "CONFIRMED", actor: "staff", at: createdAtFinal, staff: true, note: `Created (${source === "WALK_IN" ? "walk-in" : "message"})` });
  }
  const final = booked ? 1 : rng(); // placed stays go to plan
  if (past) {
    if (final < 0.1) events.push({ from: "CONFIRMED", to: "CANCELLED", actor: "staff", at: addMinutes(createdAtFinal, 60), staff: true, note: "Guest asked to cancel" });
    else if (final < 0.2) events.push({ from: "CONFIRMED", to: "NO_SHOW", actor: "staff", at: addMinutes(span.startAt, 60), staff: true, note: "Guest didn't arrive" });
    else events.push({ from: "CONFIRMED", to: "COMPLETED", actor: "staff", at: span.endAt, staff: true, note: "Checked out" });
  } else if (upcoming && final < 0.12) {
    events.push({ from: "CONFIRMED", to: "CANCELLED", actor: "staff", at: new Date(Math.min(addMinutes(createdAtFinal, 2880).getTime(), now.getTime())), staff: true, note: "Rescheduling; will rebook" });
  }
  const status = events.at(-1)!.to;
  // Every seeded history must be one the real state machine allows.
  for (const e of events.slice(1)) assertTransition(e.from!, e.to, e.actor, { now: e.at, startAt: span.startAt });
  return { source, status, events, createdAt: createdAtFinal };
}

function planPayments(input: {
  source: BookingSource;
  status: BookingStatus;
  events: PlannedEvent[];
  total: string;
  deposit: string;
  currency: string;
  startAt: Date;
  rng: () => number;
}): PlannedPayment[] {
  const { source, status, events, total, deposit, currency, rng } = input;
  if (status === "PENDING_PAYMENT") return [];
  const payments: PlannedPayment[] = [];
  const onlineProvider = currency === "PHP" ? "PAYMONGO" : "STRIPE";
  const methods = currency === "PHP" ? ["gcash", "maya", "card"] : ["card"];
  const balance = money(total).minus(money(deposit));

  if (source === "ONLINE") {
    payments.push({ provider: onlineProvider, method: methods[Math.floor(rng() * methods.length)]!, amount: deposit, at: events[1]!.at, staff: false });
  } else if (source === "MESSAGE") {
    payments.push({ provider: "MANUAL", method: "bank_transfer", amount: deposit, at: events[0]!.at, staff: true });
  } else {
    payments.push({ provider: "MANUAL", method: "cash", amount: total, at: events[0]!.at, staff: true });
    return payments;
  }
  if (status === "COMPLETED" && balance.gt(0)) {
    payments.push({ provider: "MANUAL", method: "cash", amount: toAmountString(balance, currency), at: input.startAt, staff: true });
  }
  return payments;
}

// ─── Main ───────────────────────────────────────────────────────────────────

async function main() {
  const presetName = process.env.SEED_PRESET || "resort";
  const preset = PRESETS[presetName];
  if (!preset) throw new Error(`Unknown SEED_PRESET "${presetName}". Use one of: ${Object.keys(PRESETS).join(", ")}.`);
  if (process.env.NODE_ENV === "production" && process.env.SEED_ALLOW_RESET !== "true") {
    throw new Error("Seeding wipes the database. Set SEED_ALLOW_RESET=true to do that in production.");
  }
  const passwords = readPasswords();
  const connectionString = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Set DATABASE_URL (and ideally DATABASE_URL_UNPOOLED).");

  const client = createPrismaClient(connectionString);
  try {
    await client.$transaction((db) => load(db, presetName, preset, passwords), { maxWait: 30_000, timeout: 180_000 });
  } finally {
    await client.$disconnect();
  }
}

async function load(db: Db, presetName: string, preset: SeedPresetDefinition, passwords: { admin: string; staff: string }) {
  const { settings } = preset;
  const tz = settings.timezone;
  const now = new Date();
  const today = localDateOf(now, tz);
  const rng = mulberry32(seedFrom(`${presetName}:${today}`));

  if (process.env.SEED_DEMO_ONLY === "true") await assertDemoDatabase(db, preset);
  await wipe(db);
  await db.settings.create({
    data: {
      id: 1,
      ...settings,
    },
  });

  const resourceIds = new Map<string, string>();
  for (const [sortOrder, r] of preset.resources.entries()) {
    const row = await db.resource.create({
      data: { slug: r.key, name: r.name, type: r.type, description: r.description, capacity: r.capacity ?? null, photos: r.photo ? [r.photo] : [], sortOrder },
    });
    resourceIds.set(r.key, row.id);
  }
  const idOf = (key: string) => {
    const id = resourceIds.get(key);
    if (!id) throw new Error(`Unknown resource key "${key}"`);
    return id;
  };

  const offerings: OfferingRow[] = [];
  for (const [sortOrder, o] of preset.offerings.entries()) {
    const ids = o.resourceKeys.map(idOf);
    const timing =
      o.mode === "WINDOW"
        ? (() => {
            const startMinute = parseTime(o.start);
            const endMinute = parseTime(o.end);
            return { startMinute, endMinute, endsNextDay: endMinute <= startMinute };
          })()
        : { durationMin: o.durationMin, slotStepMin: o.slotStepMin };
    const row = await db.offering.create({
      data: {
        slug: o.key,
        name: o.name,
        description: o.description,
        mode: o.mode,
        ...timing,
        bufferMin: o.bufferMin,
        basePrice: o.basePrice,
        weekendPrice: o.weekendPrice ?? null,
        includedGuests: o.includedGuests,
        maxGuests: o.maxGuests,
        extraGuestFee: o.extraGuestFee ?? "0",
        photoUrl: o.photo ?? null,
        sortOrder,
        resources: { connect: ids.map((id) => ({ id })) },
      },
    });
    offerings.push({ id: row.id, seed: o, resourceIds: ids });
  }

  const hours: HoursRow[] = preset.hours.flatMap((h) =>
    h.weekdays.map((weekday) => ({
      resourceId: h.resourceKey ? idOf(h.resourceKey) : null,
      weekday,
      openMinute: parseTime(h.open),
      closeMinute: parseTime(h.close),
    })),
  );
  if (hours.length > 0) await db.businessHours.createMany({ data: hours });

  const overrides: PricingOverride[] = [];
  for (const o of preset.overrides(today)) {
    const row = await db.pricingOverride.create({
      data: {
        label: o.label,
        startDate: new Date(`${o.startDate}T00:00:00Z`),
        endDate: new Date(`${o.endDate}T00:00:00Z`),
        multiplier: o.multiplier ?? null,
        fixedPrice: o.fixedPrice ?? null,
        offeringId: o.offeringKey ? offerings.find((x) => x.seed.key === o.offeringKey)!.id : null,
        resourceId: o.resourceKey ? idOf(o.resourceKey) : null,
      },
    });
    overrides.push({
      id: row.id,
      label: row.label,
      resourceId: row.resourceId,
      offeringId: row.offeringId,
      startDate: o.startDate,
      endDate: o.endDate,
      fixedPrice: o.fixedPrice ?? null,
      multiplier: o.multiplier ?? null,
      createdAt: row.createdAt,
    });
  }

  const blocked: BlockSpan[] = [];
  for (const b of preset.blocks) {
    const date = addDays(today, b.dayOffset);
    const row = await db.blockedPeriod.create({
      data: { resourceId: b.resourceKey ? idOf(b.resourceKey) : null, startAt: zonedToUtc(date, 0, tz), endAt: zonedToUtc(addDays(date, 1), 0, tz), reason: b.reason },
    });
    blocked.push({ resourceId: row.resourceId, startAt: row.startAt, endAt: row.endAt });
  }

  const adminId = await createUser(db, preset.users.admin, "ADMIN", passwords.admin);
  const staffId = await createUser(db, preset.users.staff, "STAFF", passwords.staff);

  // ── Bookings ──
  const occupied: BusySpan[] = [];
  const references = new Set<string>();
  let created = 0;
  for (let attempt = 0; created < TARGET_BOOKINGS && attempt < 500; attempt++) {
    const stay = preset.stays[attempt];
    const offering = stay ? offerings.find((x) => x.seed.key === stay.offeringKey)! : offerings[Math.floor(rng() * offerings.length)]!;
    const resourceId = stay ? idOf(stay.resourceKey) : offering.resourceIds[Math.floor(rng() * offering.resourceIds.length)]!;
    const date = addDays(today, stay ? stay.dayOffset : DAY_RANGE.from + Math.floor(rng() * (DAY_RANGE.to - DAY_RANGE.from + 1)));
    const span = spanFor(offering, resourceId, date, hours, tz, rng);
    if (!span || !isResourceFree(resourceId, span, occupied, blocked)) continue;

    const history = planHistory({ span, now, rng, leadTimeMin: settings.leadTimeMin, booked: stay?.booked });
    if (!history) continue;

    const o = offering.seed;
    const capacity = preset.resources.find((r) => idOf(r.key) === resourceId)?.capacity;
    const guestCount = sampleGuestCount(o, capacity, rng() < 0.4 ? 1 + Math.floor(rng() * 5) : 0);
    const price = quote({
      offering: { id: offering.id, basePrice: o.basePrice, weekendPrice: o.weekendPrice ?? null, includedGuests: o.includedGuests, maxGuests: o.maxGuests, extraGuestFee: o.extraGuestFee ?? "0" },
      resourceId,
      date,
      guestCount,
      overrides,
      weekendDays: settings.weekendDays,
      depositPercent: settings.depositPercent,
      currency: settings.currency,
    });
    const total = toAmountString(price.total, settings.currency);
    const deposit = toAmountString(price.deposit, settings.currency);
    const payments = planPayments({ ...history, total, deposit, currency: settings.currency, startAt: span.startAt, rng });
    const amountPaid = toAmountString(sum(payments.map((p) => p.amount)), settings.currency);

    let referenceCode = generateReferenceCode();
    while (references.has(referenceCode)) referenceCode = generateReferenceCode();
    references.add(referenceCode);

    const name = preset.customers[created % preset.customers.length]!;
    const bookingId = randomUUID();
    const secret = process.env.BETTER_AUTH_SECRET;
    const booking = await db.booking.create({
      data: {
        id: bookingId,
        referenceCode,
        // Same derivation as the app, so reminder emails for seeded bookings carry working links.
        accessTokenHash: secret
          ? hashAccessToken(deriveAccessToken(secret, bookingId))
          : createHash("sha256").update(randomBytes(32)).digest("hex"),
        resourceId,
        offeringId: offering.id,
        startAt: span.startAt,
        endAt: span.endAt,
        occupiedUntil: span.occupiedUntil,
        customerName: name,
        customerEmail: `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`,
        customerPhone: samplePhone(created),
        guestCount,
        customerNotes: rng() < 0.3 ? "Celebrating a birthday — can we arrive a bit early?" : null,
        internalNotes: history.source === "MESSAGE" ? "Booked through Facebook Messenger." : null,
        totalAmount: total,
        depositAmount: deposit,
        amountPaid,
        currency: settings.currency,
        priceBreakdown: toPriceBreakdown(price),
        status: history.status,
        source: history.source,
        holdExpiresAt: history.status === "PENDING_PAYMENT" && history.source === "ONLINE" ? addMinutes(now, settings.holdMinutes) : null,
        paymentProvider: history.source === "ONLINE" ? (settings.currency === "PHP" ? "PAYMONGO" : "STRIPE") : null,
        createdAt: history.createdAt,
      },
    });
    await db.bookingEvent.createMany({
      data: history.events.map((e) => ({
        bookingId: booking.id,
        fromStatus: e.from,
        toStatus: e.to,
        actorId: e.staff ? (e.to === "CANCELLED" ? adminId : staffId) : null,
        note: e.note,
        createdAt: e.at,
      })),
    });
    if (payments.length > 0) {
      await db.payment.createMany({
        data: payments.map((p, i) => ({
          bookingId: booking.id,
          provider: p.provider,
          providerRef: p.provider === "MANUAL" ? null : `pay_seed_${booking.referenceCode}_${i}`,
          providerEventId: p.provider === "MANUAL" ? null : `evt_seed_${booking.referenceCode}_${i}`,
          amount: p.amount,
          currency: settings.currency,
          method: p.method,
          status: "SUCCEEDED" as const,
          recordedById: p.staff ? staffId : null,
          createdAt: p.at,
        })),
      });
    }
    if (history.status !== "CANCELLED") occupied.push({ resourceId, startAt: span.startAt, occupiedUntil: span.occupiedUntil });
    created++;
  }

  const byStatus = await db.booking.groupBy({ by: ["status"], _count: true });
  console.info(`Seeded "${presetName}" — ${settings.businessName}`);
  const breakdown = byStatus.length ? ` (${byStatus.map((s) => `${s._count} ${s.status}`).join(", ")})` : "";
  console.info(`  ${preset.resources.length} resources, ${preset.offerings.length} offerings, ${created} bookings${breakdown}`);
  console.info(`  Admin: ${preset.users.admin.email}  Staff: ${preset.users.staff.email}`);
  if (!process.env.SEED_ADMIN_PASSWORD) console.info("  Demo passwords: reserva-admin-demo / reserva-staff-demo");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

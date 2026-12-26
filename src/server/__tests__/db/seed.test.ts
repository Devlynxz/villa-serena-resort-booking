import { execFileSync } from "node:child_process";
import { expect, it } from "vitest";
import { addDays, localDateOf } from "@/lib/dates";
import { db, describeDb } from "@/test/db";

function seed(preset: string, extra: Record<string, string> = {}) {
  execFileSync("npx", ["tsx", "prisma/seed.ts"], {
    env: { ...process.env, SEED_PRESET: preset, DATABASE_URL_UNPOOLED: process.env.TEST_DATABASE_URL, ...extra },
    stdio: "pipe",
    shell: process.platform === "win32",
  });
}

describeDb("seed presets", () => {
  it.each([
    ["resort", 3, ["Day Tour", "Overnight", "22 Hours", "Hall Event"]],
  ] as const)("%s: resources, offerings, one admin + one staff, ~15 bookings", async (preset, resourceCount, offeringNames) => {
    seed(preset);

    expect(await db.resource.count()).toBe(resourceCount);
    expect((await db.offering.findMany({ orderBy: { sortOrder: "asc" } })).map((o) => o.name)).toEqual(offeringNames);
    expect(await db.user.findMany({ select: { role: true }, orderBy: { role: "asc" } })).toEqual([{ role: "ADMIN" }, { role: "STAFF" }]);
    expect(await db.account.count({ where: { providerId: "credential", password: { not: null } } })).toBe(2);

    const bookings = await db.booking.findMany({ include: { events: { orderBy: { createdAt: "asc" } }, payments: true } });
    expect(bookings.length).toBe(15);
    for (const b of bookings) {
      // Every booking's last event matches its status, and money adds up.
      expect(b.events.at(-1)?.toStatus).toBe(b.status);
      expect(b.events[0]?.fromStatus).toBeNull();
      const paid = b.payments.reduce((sum, p) => sum + Number(p.amount), 0);
      expect(Number(b.amountPaid)).toBeCloseTo(paid, 2);
      expect(Number(b.amountPaid)).toBeLessThanOrEqual(Number(b.totalAmount));
    }
  }, 120_000);

  it("resort: Holy Week override is in the future", async () => {
    seed("resort");
    const [holyWeek] = await db.pricingOverride.findMany();
    expect(holyWeek?.label).toBe("Holy Week");
    expect(holyWeek!.endDate.getTime()).toBeGreaterThan(Date.now() - 86_400_000);
    expect(holyWeek!.multiplier?.toString()).toBe("1.5");
  }, 120_000);

  it("resort: its own brand, fake phone numbers, groups that fit, and guests around today", async () => {
    seed("resort");
    const settings = await db.settings.findUniqueOrThrow({ where: { id: 1 } });
    expect(settings.showPoweredBy).toBe(false);
    expect(settings.contactPhone).toBe("+63 900 000 0000");

    const bookings = await db.booking.findMany({ include: { resource: true, offering: true } });
    for (const b of bookings) {
      expect(b.customerPhone).toMatch(/^\+63 900 000 00\d\d$/);
      expect(b.guestCount).toBeLessThanOrEqual(b.resource.capacity ?? Infinity);
    }

    // Whatever the hour, last night, today and tonight have guests.
    const today = localDateOf(new Date(), settings.timezone);
    const stays = bookings
      .filter((b) => b.status === "CONFIRMED" || b.status === "COMPLETED")
      .map((b) => `${localDateOf(b.startAt, settings.timezone)} ${b.offering.name} at ${b.resource.name}`);
    expect(stays).toEqual(
      expect.arrayContaining([
        `${addDays(today, -1)} Overnight at Kubo Cottage`,
        `${today} Day Tour at Main Pool Villa`,
        `${today} Overnight at Kubo Cottage`,
      ]),
    );
    // One is waiting for its deposit without a countdown, so it's still there all day.
    expect(bookings.filter((b) => b.status === "PENDING_PAYMENT" && b.source === "MESSAGE" && b.holdExpiresAt === null)).toHaveLength(1);
  }, 120_000);

  it("the nightly reset undoes changes, and refuses a database that isn't the demo", async () => {
    const reset = () => seed("resort", { SEED_DEMO_ONLY: "true" });
    seed("resort");
    await db.offering.updateMany({ where: { slug: "overnight" }, data: { name: "HACKED" } });
    await db.payment.deleteMany();
    await db.bookingEvent.deleteMany();
    await db.booking.deleteMany();
    reset();
    expect(await db.offering.count({ where: { name: "HACKED" } })).toBe(0);
    expect(await db.booking.count()).toBe(15);

    await db.user.updateMany({ where: { role: "ADMIN" }, data: { email: "someone@client.example" } });
    expect(reset).toThrow(/isn't the demo/);
    await db.user.updateMany({ where: { role: "ADMIN" }, data: { email: "owner@villaserena.example" } });
    await db.settings.update({ where: { id: 1 }, data: { businessName: "A real client" } });
    expect(reset).toThrow(/isn't the demo/);
    expect(await db.booking.count()).toBe(15);
  }, 240_000);
});

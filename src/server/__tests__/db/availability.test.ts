import { beforeEach, expect, it } from "vitest";
import { addMinutes, eachDate } from "@/lib/dates";
import { getDayPrices, getPublicAvailability, openStays } from "@/server/data/availability";
import { createBlockedPeriod } from "@/server/data/blocked-periods";
import { createBooking } from "@/server/data/bookings";
import {
  NOW,
  at,
  createResource,
  createSlotOffering,
  createWindowOffering,
  customer,
  db,
  describeDb,
  openEveryDay,
  resetDb,
  seedSettings,
} from "@/test/db";

describeDb("getPublicAvailability", () => {
  beforeEach(async () => {
    await resetDb();
    await seedSettings();
  });

  it("contains no customer data — only resourceId, startAt, endAt", async () => {
    const villa = await createResource({ name: "Villa" });
    const overnight = await createWindowOffering({ resourceIds: [villa.id], startMinute: 19 * 60, endMinute: 7 * 60, slug: "overnight" });
    await createBooking(
      {
        offering: { id: overnight.id },
        resourceId: villa.id,
        date: "2030-04-06",
        guestCount: 4,
        customer: { name: "Maria Santos", email: "maria@example.com", phone: "0917 123 4567" },
        customerNotes: "Birthday",
        source: "ONLINE",
      },
      { now: NOW },
    );

    const result = await getPublicAvailability({ offeringSlug: "overnight", from: "2030-04-05", to: "2030-04-07" }, { now: NOW });
    const json = JSON.stringify(result);
    for (const secret of ["Maria", "maria@example.com", "0917", "Birthday", "RSV-", "PENDING", "priceBreakdown"]) {
      expect(json).not.toContain(secret);
    }
    for (const option of result!.options) expect(Object.keys(option).sort()).toEqual(["endAt", "resourceId", "startAt"]);
    // The booked night is simply absent.
    expect(result!.options.map((o) => o.startAt.toISOString())).toEqual([
      at("2030-04-05", "19:00").toISOString(),
      at("2030-04-07", "19:00").toISOString(),
    ]);
  });

  it("treats an expired hold as free and respects blocks", async () => {
    const court = await createResource({ name: "Court" });
    await openEveryDay(9 * 60, 12 * 60);
    const offering = await createSlotOffering({ resourceIds: [court.id], durationMin: 60, slug: "court" });
    await createBooking(
      { offering: { id: offering.id }, resourceId: court.id, date: "2030-04-06", startMinute: 9 * 60, guestCount: 2, customer: customer(), source: "ONLINE" },
      { now: NOW },
    );
    await createBlockedPeriod({ resourceId: court.id, startAt: at("2030-04-06", "11:00"), endAt: at("2030-04-06", "12:00") }, { now: NOW });

    const times = async (now: Date) =>
      (await getPublicAvailability({ offeringSlug: "court", from: "2030-04-06", to: "2030-04-06" }, { now }))!.options.map((o) =>
        o.startAt.toISOString(),
      );
    expect(await times(NOW)).toEqual([at("2030-04-06", "10:00").toISOString()]);
    expect(await times(addMinutes(NOW, 16))).toEqual([at("2030-04-06", "09:00").toISOString(), at("2030-04-06", "10:00").toISOString()]);
  });

  it("returns null for an unknown or inactive offering", async () => {
    expect(await getPublicAvailability({ offeringSlug: "nope", from: "2030-04-06", to: "2030-04-06" }, { now: NOW })).toBeNull();
  });
});

describeDb("openStays", () => {
  beforeEach(async () => {
    await resetDb();
    await seedSettings();
  });

  it("lists where each package can still be sold, as staff may sell them", async () => {
    const villa = await createResource({ name: "Villa", sortOrder: 1 });
    const cottage = await createResource({ name: "Cottage", sortOrder: 2 });
    const both = [villa.id, cottage.id];
    const day = await createWindowOffering({ resourceIds: both, startMinute: 8 * 60, endMinute: 17 * 60, slug: "day" });
    const long = await createWindowOffering({ resourceIds: both, startMinute: 14 * 60, endMinute: 12 * 60, slug: "long" });
    await createBooking(
      { offering: { id: long.id }, resourceId: villa.id, date: "2030-04-02", guestCount: 4, customer: customer(), source: "WALK_IN" },
      { now: NOW },
    );
    await createBlockedPeriod({ resourceId: cottage.id, startAt: at("2030-04-04", "00:00"), endAt: at("2030-04-05", "00:00") }, { now: NOW });

    const counts = async (now: Date, from = "2030-04-01", to = "2030-04-04") => {
      const open = await openStays(from, to, { now, locale: "en-PH" });
      const count = (id: string) => eachDate(from, to).map((date) => open.filter((o) => o.offeringId === id && o.date === date).length);
      return { [day.id]: count(day.id), [long.id]: count(long.id) };
    };

    const morning = await counts(at("2030-04-01", "07:55"));
    expect(morning[day.id]).toEqual([2, 1, 1, 1]); // 2 Apr overlaps the arrival, 3 Apr the departure, 4 Apr the block
    expect(morning[long.id]).toEqual([2, 1, 1, 1]);
    // Once a stay has started it can't be sold, but five minutes before it still could be.
    expect((await counts(at("2030-04-01", "08:01")))[day.id]![0]).toBe(0);
    // Staff aren't held to the website's booking horizon.
    expect((await counts(NOW, "2032-04-01", "2032-04-01"))[day.id]).toEqual([2]);
  });
});

describeDb("getDayPrices", () => {
  beforeEach(async () => {
    await resetDb();
    await seedSettings();
  });

  it("prices every date: weekday, weekend, a special rate and extra guests", async () => {
    const villa = await createResource({ name: "Villa" });
    const night = await createWindowOffering({ resourceIds: [villa.id], startMinute: 19 * 60, endMinute: 7 * 60, slug: "night" });
    await db.offering.update({ where: { id: night.id }, data: { weekendPrice: "12000", includedGuests: 10, extraGuestFee: "250" } });
    await db.pricingOverride.create({
      data: { label: "Holy Week", offeringId: night.id, startDate: new Date("2030-04-06"), endDate: new Date("2030-04-07"), multiplier: "1.5" },
    });
    const prices = async (guests: number) =>
      (await getDayPrices({ offeringSlug: "night", guests, from: "2030-04-04", to: "2030-04-07" }, "en-PH"))!.map((p) => [p.date.slice(8), p.total, p.special]);

    // Thursday, Friday (weekend rate), then Saturday and Sunday on the special rate.
    expect(await prices(4)).toEqual([
      ["04", "₱10,000", false],
      ["05", "₱12,000", true],
      ["06", "₱18,000", true],
      ["07", "₱15,000", true],
    ]);
    expect((await prices(12))[0]).toEqual(["04", "₱10,500", false]);
    // More than the package takes is priced at its limit, never past it.
    expect((await prices(500))[0]).toEqual(["04", "₱12,500", false]);
  });

  it("returns null for an unknown package", async () => {
    expect(await getDayPrices({ offeringSlug: "nope", guests: 2, from: "2030-04-04", to: "2030-04-04" }, "en-PH")).toBeNull();
  });
});

import { beforeEach, expect, it } from "vitest";
import { addMinutes } from "@/lib/dates";
import { getPublicAvailability, openCounts } from "@/server/data/availability";
import { createBlockedPeriod } from "@/server/data/blocked-periods";
import { createBooking } from "@/server/data/bookings";
import {
  NOW,
  at,
  createResource,
  createSlotOffering,
  createWindowOffering,
  customer,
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

describeDb("openCounts", () => {
  beforeEach(async () => {
    await resetDb();
    await seedSettings();
  });

  it("counts the places each package can still be sold at, as staff may sell them", async () => {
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

    const counts = async (now: Date, from = "2030-04-01", to = "2030-04-04") =>
      Object.fromEntries((await openCounts(from, to, { now })).map((o) => [o.offeringId, o.days.map((d) => d.open)]));

    const morning = await counts(at("2030-04-01", "07:55"));
    expect(morning[day.id]).toEqual([2, 1, 1, 1]); // 2 Apr overlaps the arrival, 3 Apr the departure, 4 Apr the block
    expect(morning[long.id]).toEqual([2, 1, 1, 1]);
    // Once a stay has started it can't be sold, but five minutes before it still could be.
    expect((await counts(at("2030-04-01", "08:01")))[day.id]![0]).toBeNull();
    // Staff aren't held to the website's booking horizon.
    expect((await counts(NOW, "2032-04-01", "2032-04-01"))[day.id]).toEqual([2]);
  });
});

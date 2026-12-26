import { describe, expect, it } from "vitest";
import { zonedToUtc } from "../dates";
import { type Half, halfOfMinute, halfSpan, overlaps, staffDate } from "../day-halves";

const TZ = "Asia/Manila";
const at = (date: string, hour: number) => zonedToUtc(date, hour * 60, TZ);
const halvesOf = (startAt: Date, endAt: Date) =>
  ["2030-04-05", "2030-04-06"].flatMap((d) => (["day", "night"] as Half[]).filter((h) => overlaps({ startAt, endAt }, halfSpan(d, h, TZ))).map((h) => `${d} ${h}`));

describe("day halves", () => {
  it("joins up: each half starts where the last one ended", () => {
    expect(halfSpan("2030-04-05", "night", TZ).startAt).toEqual(halfSpan("2030-04-05", "day", TZ).endAt);
    expect(halfSpan("2030-04-05", "night", TZ).endAt).toEqual(halfSpan("2030-04-06", "day", TZ).startAt);
  });

  it("puts each kind of stay in the halves it fills", () => {
    expect(halvesOf(at("2030-04-05", 8), at("2030-04-05", 17))).toEqual(["2030-04-05 day"]);
    expect(halvesOf(at("2030-04-05", 19), at("2030-04-06", 7))).toEqual(["2030-04-05 night"]);
    expect(halvesOf(at("2030-04-05", 14), at("2030-04-06", 12))).toEqual(["2030-04-05 day", "2030-04-05 night", "2030-04-06 day"]);
  });

  it("sorts stays by when they start", () => {
    expect([6, 8, 14, 18, 19].map((h) => halfOfMinute(h * 60))).toEqual(["night", "day", "day", "night", "night"]);
  });

  it("counts the small hours as the night before", () => {
    expect(staffDate(at("2030-04-06", 2), TZ)).toBe("2030-04-05");
    expect(staffDate(at("2030-04-06", 7), TZ)).toBe("2030-04-06");
  });
});

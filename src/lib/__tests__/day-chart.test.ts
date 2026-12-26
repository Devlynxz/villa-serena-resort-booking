import { describe, expect, it } from "vitest";
import { assignRows, barState, chartDate, dayMarks, dayPosition, minutePosition, rangePosition, splitStays, windowMinutes } from "../day-chart";

const H = (h: number) => h * 60;
const n = (s: string) => s.replace(/ /g, " ");

describe("positions on the 6 AM to noon day", () => {
  it("places the resort's stays", () => {
    expect(dayPosition(H(8), windowMinutes({ startMinute: H(8), endMinute: H(17), endsNextDay: false }))).toEqual({ start: 2 / 30, end: 11 / 30 });
    expect(dayPosition(H(19), windowMinutes({ startMinute: H(19), endMinute: H(7), endsNextDay: true }))).toEqual({ start: 13 / 30, end: 25 / 30 });
    expect(dayPosition(H(14), windowMinutes({ startMinute: H(14), endMinute: H(12), endsNextDay: true }))).toEqual({ start: 8 / 30, end: 1 });
  });
  it("clips a stay that runs past either end", () => {
    expect(dayPosition(H(5), H(3))).toEqual({ start: 0, end: 2 / 30 });
    expect(dayPosition(H(14), H(24)).end).toBe(1);
  });
  it("puts an early-hours stay at the end of the night", () => {
    expect(dayPosition(H(1), H(4))).toEqual({ start: 19 / 30, end: 23 / 30 });
  });
  it("shows each time of day once", () => {
    expect(minutePosition(H(6))).toBe(0);
    expect(minutePosition(H(18))).toBe(12 / 30);
    expect(minutePosition(H(2))).toBe(20 / 30);
  });
  it("labels every six hours", () => {
    expect(dayMarks("en-PH").map((m) => n(m.label))).toEqual(["6 AM", "Noon", "6 PM", "Midnight", "6 AM", "Noon"]);
    expect(dayMarks("en-PH").at(-1)!.at).toBe(1);
    expect(dayMarks("en-PH", 18).map((m) => m.at)).toEqual([0, 1 / 3, 2 / 3, 1]);
  });
});

describe("rangePosition", () => {
  const from = new Date("2030-04-05T00:00:00Z");
  const to = new Date("2030-04-06T00:00:00Z");
  it("clips to the range", () => {
    expect(rangePosition({ startAt: new Date("2030-04-04T12:00:00Z"), endAt: new Date("2030-04-05T12:00:00Z") }, from, to)).toEqual({ start: 0, end: 0.5 });
  });
  it("is null outside it", () => {
    expect(rangePosition({ startAt: new Date("2030-04-06T00:00:00Z"), endAt: new Date("2030-04-06T02:00:00Z") }, from, to)).toBeNull();
  });
});

describe("chartDate", () => {
  it("stays on last night until 6 AM", () => {
    expect(chartDate(new Date("2030-04-05T21:59:00Z"), "Asia/Manila")).toBe("2030-04-05"); // 5:59 AM on the 6th
    expect(chartDate(new Date("2030-04-05T22:00:00Z"), "Asia/Manila")).toBe("2030-04-06");
  });
});

describe("barState", () => {
  const now = new Date("2030-04-05T12:00:00Z");
  const at = (startAt: string, endAt: string) => ({ startAt: new Date(startAt), endAt: new Date(endAt) });
  const today = at("2030-04-05T10:00:00Z", "2030-04-05T14:00:00Z");
  it("reads the booking against the clock", () => {
    expect(barState({ status: "PENDING_PAYMENT", ...today }, now)).toBe("waiting");
    expect(barState({ status: "CONFIRMED", ...today }, now)).toBe("here");
    expect(barState({ status: "COMPLETED", ...today }, now)).toBe("past");
    expect(barState({ status: "CONFIRMED", ...at("2030-04-05T13:00:00Z", "2030-04-05T14:00:00Z") }, now)).toBe("ahead");
    expect(barState({ status: "CONFIRMED", ...at("2030-04-05T08:00:00Z", "2030-04-05T12:00:00Z") }, now)).toBe("past");
  });
});

describe("splitStays", () => {
  const window = (slug: string, startMinute: number | null, endsNextDay: boolean, ...places: string[]) => ({
    slug,
    mode: "WINDOW" as const,
    startMinute,
    endsNextDay,
    resources: places.map((id) => ({ id })),
  });
  const names = (list: Array<{ slug: string }>) => list.map((o) => o.slug);

  it("draws stays that share places, in time order, and lists the hall", () => {
    const { stays, others } = splitStays([
      window("overnight", H(19), true, "villa", "cottage"),
      window("day", H(8), false, "villa", "cottage"),
      window("hall", H(8), false, "hall"),
    ]);
    expect(names(stays)).toEqual(["day", "overnight"]);
    expect(names(others)).toEqual(["hall"]);
  });
  it("draws everything when nothing shares a place", () => {
    const { stays, others } = splitStays([window("a", null, false, "one"), window("b", null, false, "two")]);
    expect(names(stays)).toEqual(["a", "b"]);
    expect(others).toEqual([]);
  });
  it("lists time-slot services", () => {
    const slot = { slug: "court", mode: "SLOT" as const, startMinute: null, endsNextDay: false, resources: [{ id: "one" }] };
    expect(splitStays([slot])).toEqual({ stays: [], others: [slot] });
  });
});

describe("assignRows", () => {
  const p = (start: number, end: number) => ({ start, end });
  it("gives up to three stays a row each", () => {
    expect(assignRows([p(0, 0.3), p(0.4, 0.6)])).toEqual({ rows: [0, 1], count: 2 });
  });
  it("shares rows between stays that don't overlap when there are more", () => {
    expect(assignRows([p(0, 0.3), p(0.1, 0.5), p(0.3, 0.6), p(0.5, 1)])).toEqual({ rows: [0, 1, 0, 1], count: 2 });
  });
});

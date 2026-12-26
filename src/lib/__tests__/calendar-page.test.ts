import { describe, expect, it } from "vitest";
import { calendarPage, calendarPageOf } from "../calendar-page";

describe("calendarPage", () => {
  it("starts with five weeks from this week's Sunday", () => {
    expect(calendarPage(0, "2026-12-26")).toEqual({ from: "2026-12-20", to: "2027-01-23", lead: 0, month: null });
    expect(calendarPage(-1, "2026-12-26").month).toBeNull();
  });
  it("then shows whole months, across the year end", () => {
    expect(calendarPage(1, "2026-12-26")).toEqual({ from: "2027-01-01", to: "2027-01-31", lead: 5, month: "2027-01" });
    expect(calendarPage(12, "2026-12-26")).toEqual({ from: "2027-12-01", to: "2027-12-31", lead: 3, month: "2027-12" });
  });
});

describe("calendarPageOf", () => {
  it("prefers the five weeks, then the month", () => {
    expect(calendarPageOf("2027-01-23", "2026-12-26")).toBe(0);
    expect(calendarPageOf("2027-01-24", "2026-12-26")).toBe(1);
    expect(calendarPageOf("2027-03-02", "2026-12-26")).toBe(3);
  });
  it("shows every date on the page it names, whatever day it is today", () => {
    for (let day = 1; day <= 28; day++) {
      const today = `2026-02-${String(day).padStart(2, "0")}`;
      for (const date of ["2026-02-28", "2026-03-08", "2026-03-31", "2026-05-15"]) {
        const page = calendarPage(calendarPageOf(date, today), today);
        expect(page.from <= date && date <= page.to).toBe(true);
      }
    }
  });
});

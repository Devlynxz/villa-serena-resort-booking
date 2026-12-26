import { describe, expect, it } from "vitest";
import { sampleGuestCount, samplePhone } from "../../../prisma/seeds/sample";

describe("seed sample helpers", () => {
  it("keeps sample groups within the package and the place", () => {
    expect(sampleGuestCount({ includedGuests: 10, maxGuests: 25 }, 12, 5)).toBe(12);
    expect(sampleGuestCount({ includedGuests: 10, maxGuests: 25 }, undefined, 5)).toBe(15);
    expect(sampleGuestCount({ includedGuests: 10, maxGuests: 12 }, 30, 5)).toBe(12);
  });

  it("makes obviously fake phone numbers", () => {
    expect(samplePhone(0)).toBe("+63 900 000 0001");
    expect(samplePhone(14)).toBe("+63 900 000 0015");
  });
});

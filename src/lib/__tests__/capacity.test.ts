import { describe, expect, it } from "vitest";
import { fitsGuests, groupLimit, pickResource } from "../capacity";

describe("fitsGuests", () => {
  it("compares the group with the place's capacity", () => {
    expect(fitsGuests(12, 12)).toBe(true);
    expect(fitsGuests(12, 13)).toBe(false);
  });
  it("lets any group into a place with no capacity set", () => {
    expect(fitsGuests(null, 500)).toBe(true);
  });
});

describe("groupLimit", () => {
  it("is the package limit when some place can hold it", () => {
    expect(groupLimit(25, [30, 12])).toBe(25);
    expect(groupLimit(25, [12, null])).toBe(25);
  });
  it("drops to the largest place when none can", () => {
    expect(groupLimit(25, [12, 8])).toBe(12);
  });
  it("is the package limit when there are no places", () => {
    expect(groupLimit(25, [])).toBe(25);
  });
});

describe("pickResource", () => {
  const villa = { id: "villa", capacity: 30 };
  const cottage = { id: "cottage", capacity: 12 };
  it("keeps a requested place that fits", () => {
    expect(pickResource([villa, cottage], "cottage", 10)).toBe("cottage");
  });
  it("falls back to any when the place is too small, unknown or not given", () => {
    expect(pickResource([villa, cottage], "cottage", 20)).toBe("any");
    expect(pickResource([villa, cottage], "nope", 10)).toBe("any");
    expect(pickResource([villa, cottage], undefined, 10)).toBe("any");
  });
  it("picks the only place there is", () => {
    expect(pickResource([villa], undefined, 10)).toBe("villa");
  });
});

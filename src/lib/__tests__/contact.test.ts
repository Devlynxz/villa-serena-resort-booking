import { describe, expect, it } from "vitest";
import { mapLink } from "../contact";

describe("mapLink", () => {
  it("prefers the owner's link", () => {
    expect(mapLink("Pansol", "https://maps.app.goo.gl/x")).toBe("https://maps.app.goo.gl/x");
  });
  it("searches for the address otherwise", () => {
    expect(mapLink("Purok 3, Pansol", null)).toBe("https://www.google.com/maps/search/?api=1&query=Purok%203%2C%20Pansol");
  });
});

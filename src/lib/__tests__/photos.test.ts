import { describe, expect, it } from "vitest";
import { amenityIcon } from "../amenity-icon";
import { coverPhoto, isPhotoUrl } from "../photos";

const BLOB = "https://abc123.public.blob.vercel-storage.com/photos/photo-1a2b.jpg";

describe("isPhotoUrl", () => {
  it.each([BLOB, "/demo/resort/pool-villa.jpg", "/demo/salon/chair-2.webp"])("accepts %s", (url) => {
    expect(isPhotoUrl(url)).toBe(true);
  });

  it.each([
    null,
    undefined,
    "",
    "https://evil.example/photo.jpg",
    "/demo/../secret.jpg",
    "/demo/resort/pool.png",
    "/demo/resort/sub/pool.jpg",
    "//evil.example/demo/resort/pool.jpg",
    "/uploads/resort/pool.jpg",
    "javascript:alert(1)",
  ])("refuses %s", (url) => {
    expect(isPhotoUrl(url)).toBe(false);
  });
});

describe("coverPhoto", () => {
  it("returns the first usable photo", () => {
    expect(coverPhoto(["https://evil.example/a.jpg", null, "/demo/court/court-1.jpg", BLOB])).toBe("/demo/court/court-1.jpg");
  });

  it("returns null when there is none", () => {
    expect(coverPhoto([])).toBeNull();
    expect(coverPhoto(["nope", undefined])).toBeNull();
  });
});

describe("amenityIcon", () => {
  it.each([
    ["Free Wi-Fi", "wifi"],
    ["Free coffee", "cup"],
    ["Air-conditioned", "snow"],
    ["Card and GCash accepted", "card"],
    ["Parking for 10 cars", "car"],
    ["Heated pool", "waves"],
    ["Hot showers and towels", "drop"],
    ["Kitchen and grill", "utensils"],
    ["Videoke lounge", "music"],
    ["Four bedrooms", "bed"],
    ["Paddle rental", "paddle"],
    ["Lockers", "lock"],
    ["Friendly staff", "check"],
  ])("%s → %s", (text, icon) => {
    expect(amenityIcon(text)).toBe(icon);
  });
});

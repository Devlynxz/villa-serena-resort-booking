import { describe, expect, it } from "vitest";
import { contrastRatio, greeting, greetingColor, greetingSky, isGoldenHour, isNight, mixHex, sceneColors, skyBody } from "../resort-scene";

describe("resort scene", () => {
  it("blends colours channel by channel", () => {
    expect(mixHex("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mixHex("#000000", "#ffffff", 1)).toBe("#ffffff");
    expect(mixHex("#001020", "#003040", 0.5)).toBe("#002030");
  });

  it("has a colour for every minute, and midnight joins up", () => {
    for (let minute = 0; minute < 1440; minute++) {
      for (const color of Object.values(sceneColors(minute / 60))) expect(color).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(sceneColors(6).skyTop).toBe("#a9bcdc");
    expect(sceneColors(23.9999)).toEqual(sceneColors(0));
  });

  it("puts the sun up by day and the moon at night, both above the water", () => {
    expect(skyBody(12)).toEqual({ body: "sun", x: 685, y: 160 });
    expect(skyBody(0).body).toBe("moon");
    expect(skyBody(22).body).toBe("moon");
    for (let h = 0; h < 24; h += 0.25) expect(skyBody(h).y).toBeLessThanOrEqual(600);
  });

  it("knows night, golden hour and day", () => {
    expect([3, 6, 12, 17.5, 21].map(isNight)).toEqual([true, false, false, false, true]);
    expect([3, 6, 12, 17.5, 21].map(isGoldenHour)).toEqual([false, true, false, true, false]);
  });

  it("measures contrast like WCAG", () => {
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 5);
    expect(contrastRatio("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
  });

  it("keeps the greeting (large text) readable on the sky at every minute", () => {
    for (let minute = 0; minute < 1440; minute++) {
      const hour = minute / 60;
      for (const sky of greetingSky(hour)) expect(contrastRatio(greetingColor(hour), sky), `at ${hour}`).toBeGreaterThanOrEqual(3);
    }
    expect([0, 12, 22].map(greetingColor)).toEqual(["#ffffff", "#17382f", "#ffffff"]);
  });

  it("greets by the hour", () => {
    expect([2, 5, 11.9, 12, 17.9, 18, 23].map(greeting)).toEqual([
      "Good evening",
      "Good morning",
      "Good morning",
      "Good afternoon",
      "Good afternoon",
      "Good evening",
      "Good evening",
    ]);
  });
});

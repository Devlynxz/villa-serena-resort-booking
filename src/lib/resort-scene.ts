// The staff sign-in picture: a resort drawn at the current hour. Colours are keyframed over
// 24 hours and blended in between, so every minute of the day has its own light.

/** "#a0b0c0" blended `t` (0–1) of the way to another hex colour. */
export function mixHex(a: string, b: string, t: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(channel(a, i) * (1 - t) + channel(b, i) * t).toString(16).padStart(2, "0")).join("")}`;
}

export type SceneColors = { skyTop: string; skyLow: string; hills: string; water: string };

const KEYFRAMES: ReadonlyArray<readonly [hour: number, skyTop: string, skyLow: string, hills: string, water: string]> = [
  [0, "#0d1433", "#24316b", "#141c40", "#17245a"],
  [4.8, "#141c45", "#3b4279", "#171f45", "#1d2c66"],
  [6, "#a9bcdc", "#f6d9a6", "#3f5668", "#5f8fa0"],
  [8, "#8fc4de", "#e3f1f5", "#4d7f72", "#3e9a8c"],
  [17, "#8fc4de", "#eaf1ea", "#4d7f72", "#3e9a8c"],
  [18, "#454a82", "#f3b26e", "#3b4660", "#6a7fa0"],
  [19.2, "#1b2453", "#54508a", "#1a2247", "#26366f"],
  [24, "#0d1433", "#24316b", "#141c40", "#17245a"],
];

/** Colours at `hour` (0 up to, not including, 24; fractions are minutes). */
export function sceneColors(hour: number): SceneColors {
  const next = KEYFRAMES.findIndex(([h]) => h > hour);
  const a = KEYFRAMES[next - 1]!;
  const b = KEYFRAMES[next]!;
  const t = (hour - a[0]) / (b[0] - a[0]);
  return { skyTop: mixHex(a[1], b[1], t), skyLow: mixHex(a[2], b[2], t), hills: mixHex(a[3], b[3], t), water: mixHex(a[4], b[4], t) };
}

const SUNRISE = 5.6;
const SUNSET = 18.4;

/** Where the sun (or, at night, the moon) stands in the 1440 × 900 picture. */
export function skyBody(hour: number): { body: "sun" | "moon"; x: number; y: number } {
  const up = hour > SUNRISE && hour < SUNSET;
  const t = up ? (hour - SUNRISE) / (SUNSET - SUNRISE) : ((hour + 24 - SUNSET) % 24) / (24 - SUNSET + SUNRISE);
  return { body: up ? "sun" : "moon", x: Math.round(up ? 470 + t * 430 : 660 + t * 180), y: Math.round(600 - Math.sin(t * Math.PI) * 440) };
}

/** Lamps are lit and stars are out. */
export const isNight = (hour: number) => hour < SUNRISE || hour > SUNSET;
/** The low, golden light around sunrise and sunset. */
export const isGoldenHour = (hour: number) => !isNight(hour) && (hour < 7 || hour > 16.8);
/** WCAG relative luminance of a hex colour. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** The sky behind the greeting, which sits in the top fifth of the picture. */
export function greetingSky(hour: number): string[] {
  const { skyTop, skyLow } = sceneColors(hour);
  return [skyTop, mixHex(skyTop, skyLow, 0.3)];
}

const LIGHT = "#ffffff";
const DARK = "#17382f";
/** Whichever of white and leaf reads better on the sky at this hour. */
export function greetingColor(hour: number): string {
  const worst = (color: string) => Math.min(...greetingSky(hour).map((sky) => contrastRatio(color, sky)));
  return worst(LIGHT) > worst(DARK) ? LIGHT : DARK;
}

export function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 18) return "Good afternoon";
  return "Good evening";
}

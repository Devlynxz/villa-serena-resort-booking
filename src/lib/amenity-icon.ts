// Picks an icon for a free-text amenity ("Free Wi-Fi", "Card and GCash accepted"). Owners
// type amenities as plain lines in Settings, so the icon is inferred from the words; anything
// unrecognised gets a plain check mark.

export type AmenityIcon =
  | "wifi"
  | "cup"
  | "snow"
  | "card"
  | "car"
  | "waves"
  | "drop"
  | "utensils"
  | "music"
  | "bed"
  | "paddle"
  | "lock"
  | "check";

const RULES: ReadonlyArray<[RegExp, AmenityIcon]> = [
  [/\bwi-?fi\b|internet/i, "wifi"],
  [/coffee|tea\b|drinks?\b/i, "cup"],
  [/air[- ]?con|aircon|\bac\b|air-conditioned/i, "snow"],
  [/card|gcash|maya|cash|payment/i, "card"],
  [/parking|car\b|cars\b/i, "car"],
  [/pool|swim/i, "waves"],
  [/shower|towel|toilet|restroom|bath/i, "drop"],
  [/kitchen|grill|breakfast|food|dining|bbq/i, "utensils"],
  [/videoke|karaoke|sound|music/i, "music"],
  [/bed|room|linen/i, "bed"],
  [/paddle|racket|ball|court|net\b/i, "paddle"],
  [/locker|storage|cctv|security/i, "lock"],
];

export function amenityIcon(text: string): AmenityIcon {
  return RULES.find(([pattern]) => pattern.test(text))?.[1] ?? "check";
}

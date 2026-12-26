import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { isBrandAssetUrl } from "@/lib/brand-assets";
import { isPhotoUrl } from "@/lib/photos";
import { court } from "../../../prisma/seeds/court";
import { resort } from "../../../prisma/seeds/resort";
import { salon } from "../../../prisma/seeds/salon";
import type { SeedPresetDefinition } from "../../../prisma/seeds/types";

// Every demo preset ships its own photos in public/demo/. A typo in a seed path would
// otherwise only show up as a blank frame on a client's demo site.

const presets: Record<string, SeedPresetDefinition> = { resort, court, salon };
const publicDir = fileURLToPath(new URL("../../../public", import.meta.url));

function photosOf(preset: SeedPresetDefinition): string[] {
  return [
    preset.settings.heroImageUrl,
    ...preset.resources.map((r) => r.photo),
    ...preset.offerings.map((o) => o.photo),
  ].filter((p): p is string => Boolean(p));
}

describe.each(Object.entries(presets))("%s preset photos", (name, preset) => {
  it("has a hero photo and a photo for every place and package", () => {
    expect(preset.settings.heroImageUrl).toBeTruthy();
    for (const r of preset.resources) expect(r.photo, r.key).toBeTruthy();
    for (const o of preset.offerings) expect(o.photo, o.key).toBeTruthy();
  });

  it("only uses its own demo folder, with files that exist", () => {
    for (const photo of photosOf(preset)) {
      expect(isPhotoUrl(photo), photo).toBe(true);
      expect(photo.startsWith(`/demo/${name}/`), photo).toBe(true);
      expect(existsSync(`${publicDir}${photo}`), photo).toBe(true);
    }
  });
});

describe.each(Object.entries(presets))("%s preset brand", (name, preset) => {
  it("has its own logo and app icon, as files that exist", () => {
    const { logoUrl, iconUrl } = preset.settings;
    expect(logoUrl).toBe(`/demo/${name}/logo.png`);
    expect(iconUrl).toBe(`/demo/${name}/icon.png`);
    for (const url of [logoUrl, iconUrl]) {
      expect(isBrandAssetUrl(url), url).toBe(true);
      expect(existsSync(`${publicDir}${url}`), url).toBe(true);
    }
  });
});

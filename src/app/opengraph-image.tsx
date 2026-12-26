import { ImageResponse } from "next/og";
import { isBrandAssetUrl } from "@/lib/brand-assets";
import { normalizeHex, readableTextOn } from "@/lib/color";
import { appUrl } from "@/server/app-url";
import { getSettingsOrNull } from "@/server/data/settings";
import { reservaConfig } from "@reserva/config";

export const alt = "Book online";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
// Reads the business's name and colors from the database at request time.
export const dynamic = "force-dynamic";

/** The business's icon, inlined. Only our own files are fetched; without one the image still renders. */
async function loadIcon(url: string | null): Promise<string | null> {
  if (!isBrandAssetUrl(url)) return null;
  try {
    const res = await fetch(new URL(url, appUrl()), { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (!type.startsWith("image/")) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function OpenGraphImage() {
  const settings = await getSettingsOrNull();
  const name = settings?.businessName ?? reservaConfig.brand.name;
  const line = settings?.tagline ?? reservaConfig.brand.tagline;
  const brand = normalizeHex(settings?.brandColor ?? "") ?? reservaConfig.brand.color;
  const onBrand = readableTextOn(brand);
  const icon = await loadIcon(settings?.iconUrl ?? null);

  // The footer's deep leaf, white type, the client's color as the accent.
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#03163a",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          {icon && (
            // eslint-disable-next-line @next/next/no-img-element -- rendered to PNG by next/og
            <img src={icon} width={128} height={128} alt="" style={{ borderRadius: 28 }} />
          )}
          <div
            style={{
              display: "flex",
              padding: "10px 22px",
              borderRadius: 999,
              background: brand,
              color: onBrand,
              fontSize: 26,
              fontWeight: 600,
            }}
          >
            Book online
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2 }}>{name}</div>
          <div style={{ display: "flex", fontSize: 38, color: "#d3deef" }}>{line}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 28, color: "#d3deef" }}>
          <div style={{ display: "flex", width: 44, height: 4, background: brand, borderRadius: 2 }} />
          See open dates and pay your deposit in minutes
        </div>
      </div>
    ),
    size,
  );
}

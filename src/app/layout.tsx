import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { headers } from "next/headers";
import { DemoBanner } from "@/components/demo-banner";
import { siteIcons } from "@/lib/brand-assets";
import { brandCssVars } from "@/lib/color";
import { getSettingsOrNull } from "@/server/data/settings";
import { reservaConfig } from "@reserva/config";
import "./globals.css";

// One family for everything. Its width axis does the work: normal for reading, condensed for
// headlines, times and prices (font-condensed / h1–h3 in globals.css).
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettingsOrNull();
  const icons = siteIcons(settings?.iconUrl ?? null);
  const name = settings?.businessName ?? reservaConfig.brand.name;
  const description = settings?.content.hero?.subhead ?? settings?.tagline ?? reservaConfig.brand.description;
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
    title: { default: name, template: `%s | ${name}` },
    description,
    applicationName: name,
    openGraph: { type: "website", siteName: name, title: name, description, locale: reservaConfig.locale.replace("-", "_") },
    twitter: { card: "summary_large_image", title: name, description },
    // The owner's app icon once uploaded; the Reserva kit icons until then.
    icons: { icon: icons.icon, apple: icons.apple },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eceeed" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1419" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Set by src/proxy.ts. Reading headers makes every page dynamic, which the CSP nonce requires.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const settings = await getSettingsOrNull();
  const brand = brandCssVars(settings?.brandColor ?? reservaConfig.brand.color, reservaConfig.brand.color);

  return (
    <html lang="en" className={archivo.variable}>
      <head>
        <style nonce={nonce}>{`:root{${brand}}`}</style>
      </head>
      <body className="min-h-dvh antialiased">
        {/* First tab stop on every page. Public and admin layouts both mark their content #main. */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-surface focus:px-3 focus:py-2 focus:text-ink"
        >
          Skip to content
        </a>
        <DemoBanner />
        {children}
      </body>
    </html>
  );
}

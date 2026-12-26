import Link from "next/link";
import { BusinessBrand } from "@/components/brand/business-brand";
import { PoweredByReserva } from "@/components/brand/reserva-logo";
import { buttonStyles } from "@/components/ui";
import { brandMark, isBrandAssetUrl } from "@/lib/brand-assets";
import { mapLink } from "@/lib/contact";
import { isDemo } from "@/server/demo";
import { getSettingsOrNull } from "@/server/data/settings";
import { reservaConfig } from "@reserva/config";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettingsOrNull();
  const name = settings?.businessName ?? reservaConfig.brand.name;
  const mark = brandMark({ businessName: name, logoUrl: settings?.logoUrl ?? null, iconUrl: settings?.iconUrl ?? null });
  const footerLink = "underline-offset-4 hover:text-white hover:underline";

  return (
    <div className="group/page flex min-h-dvh flex-col">
      <header>
        <div className="mx-auto flex h-[4.5rem] max-w-6xl items-center justify-between gap-4 px-5 md:px-8">
          <Link href="/" className="flex min-w-0 items-center">
            <BusinessBrand mark={mark} />
          </Link>
          <nav aria-label="Main" className="flex shrink-0 items-center gap-5 text-[0.9375rem] font-semibold">
            <Link href="/lookup" className="py-2 underline underline-offset-4 decoration-line-strong hover:decoration-current">
              Find my booking
            </Link>
            {/* Wrapped: the sticky bar covers phones, and a class on the button can't beat its own inline-flex. */}
            <span className="hidden md:block">
              <Link href="/book" className={buttonStyles()}>
                Book now
              </Link>
            </span>
          </nav>
        </div>
      </header>

      <div id="main" className="flex-1">
        {children}
      </div>

      <footer className="mt-16 bg-leaf text-leaf-muted">
        {/* Room for a pinned action bar, only while the page shows one, so the footer is never
            covered: "mobile" bars stop at md, "narrow" ones at lg. */}
        <div className="mx-auto grid max-w-6xl gap-6 px-5 pt-10 pb-10 group-has-[[data-action-bar]]/page:pb-28 md:grid-cols-[1.4fr_1fr_1fr] md:gap-10 md:px-8 md:pt-12 md:group-has-[[data-action-bar=mobile]]/page:pb-12 lg:group-has-[[data-action-bar=narrow]]/page:pb-12">
          <div className="space-y-1">
            {/* The icon, not the logo: logos are drawn for light backgrounds. */}
            {isBrandAssetUrl(settings?.iconUrl) && (
              // eslint-disable-next-line @next/next/no-img-element -- owner-uploaded or demo icon
              <img src={settings.iconUrl} alt="" width={56} height={56} loading="lazy" className="mb-3 size-14 rounded-xl" />
            )}
            <p className="font-heading text-[1.75rem] text-white">{name}</p>
            {settings?.tagline && <p>{settings.tagline}</p>}
          </div>
          {settings?.address ? (
            <div className="space-y-1">
              <p>{settings.address}</p>
              {/* A demo's address is made up: a map would show somebody else's business. */}
              {!isDemo() && (
                <p>
                  <a href={mapLink(settings.address, settings.mapUrl)} target="_blank" rel="noopener noreferrer" className="font-semibold text-white underline underline-offset-4">
                    Open in Google Maps
                  </a>
                </p>
              )}
            </div>
          ) : (
            <span className="hidden md:block" />
          )}
          <div className="space-y-1">
            {settings?.contactPhone && (
              <p>
                <a href={`tel:${settings.contactPhone.replace(/[^\d+]/g, "")}`} className={footerLink}>
                  {settings.contactPhone}
                </a>
              </p>
            )}
            {settings?.contactEmail && (
              <p>
                <a href={`mailto:${settings.contactEmail}`} className={footerLink}>
                  {settings.contactEmail}
                </a>
              </p>
            )}
            <p>
              <Link href="/sign-in" className={footerLink}>
                Staff sign in
              </Link>
            </p>
            {(settings?.showPoweredBy ?? true) && <PoweredByReserva className="pt-2" />}
          </div>
        </div>
      </footer>
    </div>
  );
}

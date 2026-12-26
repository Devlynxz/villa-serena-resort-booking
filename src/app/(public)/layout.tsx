import Link from "next/link";
import { BusinessBrand } from "@/components/brand/business-brand";
import { PoweredByReserva } from "@/components/brand/reserva-logo";
import { SiteNav, type SiteLink } from "@/components/site-nav";
import { Icon, type IconName, buttonStyles } from "@/components/ui";
import { brandMark } from "@/lib/brand-assets";
import { mapLink } from "@/lib/contact";
import { isDemo } from "@/server/demo";
import { type BusinessSettings, getSettingsOrNull } from "@/server/data/settings";
import { env } from "@/server/env";
import { reservaConfig } from "@reserva/config";

const LINKS: SiteLink[] = [
  { href: "/", label: "Home" },
  { href: "/#places", label: "Places" },
  { href: "/#stays", label: "Stays and prices" },
  { href: "/#good", label: "Good to know" },
  { href: "/lookup", label: "My booking" },
];

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettingsOrNull();
  const name = settings?.businessName ?? reservaConfig.brand.name;
  const iconUrl = settings?.iconUrl ?? null;
  const phone = settings?.contactPhone;
  const tel = `tel:${phone?.replace(/[^\d+]/g, "")}`;
  const email = settings?.contactEmail;
  const footerLink = "inline-flex min-h-10 items-center gap-2.5 text-[#d3deef] underline-offset-4 hover:text-white hover:underline";

  return (
    <div className="flex min-h-dvh flex-col">
      {(phone || email || settings?.address) && (
        <div className="on-navy bg-navy text-[0.9375rem] text-white">
          <div className="wrap flex min-h-11 items-center gap-8">
            {phone && (
              <a href={tel} className="inline-flex min-h-11 items-center gap-2.5 whitespace-nowrap hover:underline">
                <Icon name="phone" className="size-5" /> {phone}
              </a>
            )}
            {email && (
              <a href={`mailto:${email}`} className="hidden min-h-11 items-center gap-2.5 whitespace-nowrap hover:underline sm:inline-flex">
                <Icon name="mail" className="size-5" /> {email}
              </a>
            )}
            {settings?.address && (
              <span className="ml-auto hidden items-center gap-2.5 lg:inline-flex">
                <Icon name="pin" className="size-5 shrink-0" /> {settings.address}
              </span>
            )}
          </div>
        </div>
      )}

      <header className="relative z-20 bg-surface">
        <div className="wrap flex min-h-[4.5rem] items-center gap-3 lg:min-h-[5.25rem] lg:gap-6">
          <Link href="/" className="mr-auto flex min-w-0 items-center">
            <BusinessBrand mark={brandMark({ businessName: name, logoUrl: settings?.logoUrl ?? null, iconUrl })} />
          </Link>
          <SiteNav links={LINKS} />
          <Link href="/#dates" className={buttonStyles({ className: "max-sm:px-4" })}>
            Book now <Icon name="calendar" className="size-5 max-sm:hidden" />
          </Link>
        </div>
      </header>

      <div id="main" className="flex-1">
        {children}
      </div>

      {settings && <Trust settings={settings} />}

      <div className="banig" aria-hidden="true" />
      <footer className="on-navy bg-navy text-[#d3deef]">
        <div className="wrap grid gap-x-10 gap-y-7 py-11 sm:grid-cols-2 lg:grid-cols-[1.3fr_1.3fr_0.9fr_1.2fr]">
          <div>
            {/* The icon, not the logo: logos are drawn for light backgrounds. */}
            <BusinessBrand mark={brandMark({ businessName: name, logoUrl: null, iconUrl })} className="text-white" />
            {settings?.tagline && <p className="mt-4 max-w-xs">{settings.tagline}</p>}
            {(settings?.showPoweredBy ?? true) && <PoweredByReserva className="mt-4" />}
          </div>
          <div>
            <h2 className="mb-2 text-[1.0625rem] text-white">Contact</h2>
            <ul>
              {settings?.address && (
                <li>
                  {/* A demo's address is made up: a map would show somebody else's business. */}
                  {isDemo() ? (
                    <span className={footerLink.replace(/hover:\S+/g, "")}>
                      <Icon name="pin" className="size-5 shrink-0" /> {settings.address}
                    </span>
                  ) : (
                    <a href={mapLink(settings.address, settings.mapUrl)} target="_blank" rel="noopener noreferrer" className={footerLink}>
                      <Icon name="pin" className="size-5 shrink-0" /> {settings.address}
                      <span className="sr-only"> (opens Google Maps)</span>
                    </a>
                  )}
                </li>
              )}
              {phone && (
                <li>
                  <a href={tel} className={footerLink}>
                    <Icon name="phone" className="size-5 shrink-0" /> {phone}
                  </a>
                </li>
              )}
              {email && (
                <li>
                  <a href={`mailto:${email}`} className={footerLink}>
                    <Icon name="mail" className="size-5 shrink-0" /> {email}
                  </a>
                </li>
              )}
            </ul>
          </div>
          <nav aria-label="Footer">
            <h2 className="mb-2 text-[1.0625rem] text-white">Pages</h2>
            <ul>
              {LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={footerLink}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {phone && (
            <div>
              <h2 className="mb-2 text-[1.0625rem] text-white">Talk to us</h2>
              <p>Questions about a date or a big group? Call the front desk.</p>
              <a href={tel} className="mt-3.5 inline-flex min-h-12 items-center gap-2.5 rounded-control bg-[#0f7a3d] px-5 font-bold text-white hover:bg-[#0b6030]">
                <Icon name="phone" className="size-5" /> Call us
              </a>
            </div>
          )}
        </div>
        <div className="border-t border-white/15 text-[0.9375rem]">
          <div className="wrap flex min-h-14 flex-wrap items-center justify-between gap-x-4">
            <span>
              © {new Date().getFullYear()} {name}
            </span>
            <Link href="/sign-in" className={footerLink}>
              Staff sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

const PAY_WITH = { paymongo: "GCash, Maya or card.", stripe: "By card.", none: null } as const;

/** Four facts that are true of every business on this system, from its own settings. */
function Trust({ settings }: { settings: BusinessSettings }) {
  const percent = Number(settings.depositPercent);
  const payWith = PAY_WITH[env().PAYMENT_PROVIDER];
  const facts: { icon: IconName; title: string; text: string }[] = [
    { icon: "calendar", title: "Real open dates", text: "You only see dates that are really free." },
    percent >= 100
      ? { icon: "tag", title: "Pay once", text: "Nothing more to pay when you arrive." }
      : { icon: "tag", title: percent === 50 ? "Half now, half later" : `${percent}% now, the rest later`, text: "Pay the rest when you arrive." },
    payWith ? { icon: "lock", title: "Pay online", text: payWith } : { icon: "phone", title: "Pay us directly", text: "We confirm once your deposit arrives." },
    { icon: "ticket", title: "One booking code", text: "Open your booking any time with it." },
  ];
  return (
    <div className="bg-navy-2 text-white">
      <ul className="wrap grid gap-6 py-7 sm:grid-cols-2 lg:grid-cols-4">
        {facts.map((f) => (
          <li key={f.title} className="flex items-center gap-4 text-[0.9375rem] leading-snug">
            <span className="flex size-13 shrink-0 items-center justify-center rounded-full bg-brand text-brand-contrast">
              <Icon name={f.icon} className="size-6" />
            </span>
            <p>
              <b className="block text-[1.0625rem]">{f.title}</b>
              {f.text}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

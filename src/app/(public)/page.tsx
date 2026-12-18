import Link from "next/link";
import { headers } from "next/headers";
import { Flap, Icon, Photo, buttonStyles } from "@/components/ui";
import { amenityIcon } from "@/lib/amenity-icon";
import { type LocalDate, addDays, localDateOf } from "@/lib/dates";
import { formatClock, formatShortDate, scheduleParts } from "@/lib/display";
import { offeringCopy } from "@/lib/offering-copy";
import { coverPhoto, isPhotoUrl } from "@/lib/photos";
import { getPublicAvailability } from "@/server/data/availability";
import { type PublicOffering, listPublicOfferings } from "@/server/data/public";
import { type BusinessSettings, getSettingsOrNull } from "@/server/data/settings";
import { reservaConfig } from "@reserva/config";

const LOCALE = reservaConfig.locale;

type NextOpening = { offering: PublicOffering; startAt: Date } | { offering: PublicOffering; startAt: null };

/** Earliest bookable start per offering within the next few weeks: real availability, up front. */
async function nextOpenings(offerings: PublicOffering[], settings: BusinessSettings): Promise<NextOpening[]> {
  const today: LocalDate = localDateOf(new Date(), settings.timezone);
  const to = addDays(today, Math.min(settings.maxAdvanceDays, 30));
  return Promise.all(
    offerings.map(async (offering) => {
      const availability = await getPublicAvailability({ offeringSlug: offering.slug, from: today, to });
      const first = availability?.options.reduce<Date | null>((min, o) => (!min || o.startAt < min ? o.startAt : min), null);
      return { offering, startAt: first ?? null };
    }),
  );
}

export default async function HomePage() {
  const settings = await getSettingsOrNull();
  if (!settings) return <SetupNeeded />;

  const offerings = await listPublicOfferings();
  const openings = await nextOpenings(offerings, settings);
  const { content, timezone: tz, currency } = settings;
  const headline = content.hero?.headline ?? settings.tagline ?? settings.businessName;
  const subhead = content.hero?.subhead ?? reservaConfig.brand.description;
  const isServices = offerings.length > 0 && offerings.every((o) => o.mode === "SLOT");
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const heroPhoto = isPhotoUrl(settings.heroImageUrl) ? settings.heroImageUrl : null;
  const places = uniqueResources(offerings);
  const offeringPhoto = (o: PublicOffering) => (isPhotoUrl(o.photoUrl) ? o.photoUrl : coverPhoto(o.resources.flatMap((r) => r.photos)));
  const offeringsHavePhotos = offerings.some((o) => offeringPhoto(o));
  const placesAreStaff = places.length > 0 && places.every((r) => r.type === "STAFF");

  return (
    <main>
      <JsonLd settings={settings} nonce={nonce} />

      {/* The place itself, with its name board mounted on the photo like a station sign. */}
      {heroPhoto && (
        <section className="relative bg-board">
          <Photo src={heroPhoto} alt={settings.businessName} priority className="h-[17rem] w-full sm:h-[28rem] lg:h-[32rem]" />
          <div className="absolute inset-x-0 bottom-0">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="max-w-[44rem] rounded-t-board bg-board px-4 pt-4 text-board-ink sm:px-7 sm:pt-7">
                <h1 className="font-compressed text-[2.75rem] leading-[0.92] font-extrabold tracking-[-0.01em] sm:text-[4.75rem]">
                  {headline}
                </h1>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Hero: what this place is, and when you can actually get in, read off a departure board. */}
      <section className="bg-board text-board-ink">
        <div
          className={`mx-auto grid max-w-6xl gap-10 px-4 pb-12 sm:px-6 sm:pb-16 lg:grid-cols-[1fr_1.05fr] lg:gap-16 ${heroPhoto ? "pt-5 sm:pt-8 lg:items-start" : "pt-10 sm:pt-16 lg:items-end"}`}
        >
          <div className="space-y-6">
            {!heroPhoto && (
              <h1 className="font-compressed text-[3.25rem] leading-[0.92] font-extrabold tracking-[-0.01em] sm:text-[5.25rem]">
                {headline}
              </h1>
            )}
            <p className="max-w-md text-lg leading-relaxed text-board-muted">{subhead}</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/book" className={buttonStyles({ size: "lg" })}>
                Book now
              </Link>
              <a
                href="#offerings"
                className="inline-flex h-12 items-center justify-center rounded-control border border-board-line px-6 font-semibold text-board-ink transition-colors hover:border-board-muted"
              >
                {isServices ? "See services and prices" : "See packages and prices"}
              </a>
            </div>
          </div>

          {openings.length > 0 && (
            <div className="rounded-board border border-board-line bg-board-raised/40">
              <div className="flex items-baseline justify-between gap-4 border-b border-board-line px-4 py-3 sm:px-5">
                <h2 className="text-lg font-bold">Next openings</h2>
                <p className="text-sm text-board-muted">{isServices ? "Earliest free time" : "Earliest free date"}</p>
              </div>
              <ul className="divide-y divide-board-line">
                {openings.map(({ offering, startAt }, index) => (
                  <li key={offering.slug} className="board-row" style={{ animationDelay: `${index * 70}ms` }}>
                    <Link
                      href={`/book?offering=${offering.slug}`}
                      className="group grid grid-cols-[auto_1fr_auto] items-center gap-4 px-4 py-3.5 transition-colors hover:bg-board-raised sm:px-5"
                    >
                      {startAt ? (
                        <Flap text={formatClock(startAt, tz, LOCALE)} className="w-[7.5rem] text-xl sm:w-[8.5rem] sm:text-2xl" />
                      ) : (
                        <span className="w-[7.5rem] text-sm font-semibold text-board-muted sm:w-[8.5rem]">Fully booked</span>
                      )}
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{offering.name}</span>
                        <span className="block text-sm text-board-muted">
                          {startAt ? formatShortDate(startAt, tz, LOCALE) : "No openings in the next few weeks"}
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-brand-lit group-hover:underline group-hover:underline-offset-4">
                        Book
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Offerings, set as a printed timetable: what, how long, how much. */}
      <section id="offerings" aria-labelledby="offerings-title" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="offerings-title" className="text-4xl font-extrabold sm:text-5xl">
              {isServices ? "Services" : "Packages"}
            </h2>
            {offerings.length > 0 && (
              <p className="text-ink-muted">
                Prices in {currency}. A {settings.depositPercent}% deposit holds your booking.
              </p>
            )}
          </div>
          {offerings.length === 0 ? (
            <p className="mt-4 text-ink-muted">Nothing is open for booking right now. Contact us and we&apos;ll help you directly.</p>
          ) : (
            <ul className="mt-8 border-t-2 border-ink">
              {offerings.map((offering) => {
                const copy = offeringCopy(offering, currency, LOCALE);
                const time = scheduleParts(offering, LOCALE);
                return (
                  <li
                    key={offering.slug}
                    className={`grid gap-y-2 border-b border-line py-6 sm:items-baseline sm:gap-x-8 sm:gap-y-3 ${
                      offeringsHavePhotos ? "grid-cols-[5.5rem_1fr] gap-x-4 sm:grid-cols-[10rem_9rem_1fr_auto]" : "sm:grid-cols-[11rem_1fr_auto]"
                    }`}
                  >
                    {offeringsHavePhotos && (
                      <Photo
                        src={offeringPhoto(offering)}
                        alt=""
                        className="row-span-3 aspect-square w-full self-start rounded-card sm:row-span-1 sm:aspect-[4/3]"
                        fallback={<span className="row-span-3 sm:row-span-1" />}
                      />
                    )}
                    {/* Departure-board column: the start (or duration) large, where it ends underneath. */}
                    <p>
                      <span className="sr-only">{copy.schedule}</span>
                      <span aria-hidden="true" className="block font-condensed text-2xl leading-none font-bold whitespace-nowrap sm:text-[1.625rem]">
                        {time.lead}
                      </span>
                      {time.detail && (
                        <span aria-hidden="true" className="mt-1.5 block text-sm text-ink-muted">
                          {time.detail}
                        </span>
                      )}
                    </p>
                    <div className="min-w-0 space-y-1.5">
                      <h3 className="text-2xl font-bold">{offering.name}</h3>
                      {offering.description && <p className="max-w-prose text-ink-muted">{offering.description}</p>}
                      <p className="text-sm text-ink-muted">
                        {[copy.where, copy.guests].filter(Boolean).join(". ")}
                        {copy.where && !copy.guests ? "." : ""}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-6 sm:justify-end">
                      <p className="sm:text-right">
                        <span className="block font-condensed text-3xl font-bold">{copy.price}</span>
                        {copy.weekendPrice && <span className="block text-sm text-ink-muted">Weekends {copy.weekendPrice}</span>}
                      </p>
                      <Link
                        href={`/book?offering=${offering.slug}`}
                        className={buttonStyles({ variant: "secondary" })}
                        aria-label={`Book ${offering.name}`}
                      >
                        Book
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {places.some((r) => r.photos.some(isPhotoUrl)) && (
        <section aria-labelledby="places-title" className="border-t border-line">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <h2 id="places-title" className="text-4xl font-extrabold sm:text-5xl">
              {placesAreStaff ? "The team" : "The places"}
            </h2>
            <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-3">
              {places.map((place) => (
                <li key={place.id}>
                  <Photo
                    src={coverPhoto(place.photos)}
                    alt=""
                    className="aspect-[4/3] w-full rounded-card"
                    fallback={
                      <span className="flex aspect-[4/3] w-full items-center justify-center rounded-card border border-line text-ink-muted">
                        <Icon name={place.type === "STAFF" ? "users" : "door"} className="size-8" />
                      </span>
                    }
                  />
                  <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t-2 border-ink pt-3 sm:mt-4">
                    <h3 className="text-xl font-bold sm:text-2xl">{place.name}</h3>
                    {place.capacity && (
                      <p className="flex shrink-0 items-center gap-1.5 text-sm text-ink-muted">
                        <Icon name="users" className="size-4" />
                        Up to {place.capacity}
                      </p>
                    )}
                  </div>
                  {place.description && <p className="mt-1.5 text-sm text-ink-muted sm:text-base">{place.description}</p>}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <div className="mx-auto grid max-w-6xl gap-14 border-t border-line px-4 py-14 sm:px-6 lg:grid-cols-2">
        {content.amenities.length > 0 && (
          <section aria-labelledby="amenities-title">
            <h2 id="amenities-title" className="text-3xl font-extrabold">
              What&apos;s included
            </h2>
            <ul className="mt-6 grid grid-cols-1 gap-x-8 gap-y-3.5 sm:grid-cols-2">
              {content.amenities.map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-surface text-brand-ink ring-1 ring-line">
                    <Icon name={amenityIcon(item)} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="visit-title">
          <h2 id="visit-title" className="text-3xl font-extrabold">
            Find us
          </h2>
          <dl className="mt-6 space-y-4">
            {settings.address && (
              <div>
                <dt className="flex items-center gap-2 text-sm font-semibold text-ink-muted">
                  <Icon name="pin" className="size-4" />
                  Address
                </dt>
                <dd className="mt-1">
                  {settings.address}
                  <br />
                  <a
                    href={settings.mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address)}`}
                    className="font-semibold text-brand-ink underline underline-offset-4"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open in Google Maps
                  </a>
                </dd>
              </div>
            )}
            {settings.contactPhone && (
              <div>
                <dt className="flex items-center gap-2 text-sm font-semibold text-ink-muted">
                  <Icon name="phone" className="size-4" />
                  Phone
                </dt>
                <dd className="mt-1">
                  <a href={`tel:${settings.contactPhone.replace(/[^\d+]/g, "")}`} className="font-semibold underline underline-offset-4">
                    {settings.contactPhone}
                  </a>
                </dd>
              </div>
            )}
            {settings.contactEmail && (
              <div>
                <dt className="flex items-center gap-2 text-sm font-semibold text-ink-muted">
                  <Icon name="mail" className="size-4" />
                  Email
                </dt>
                <dd className="mt-1">
                  <a href={`mailto:${settings.contactEmail}`} className="font-semibold underline underline-offset-4">
                    {settings.contactEmail}
                  </a>
                </dd>
              </div>
            )}
          </dl>
        </section>
      </div>

      {content.faq.length > 0 && (
        <section aria-labelledby="faq-title" className="border-t border-line">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6"><div className="max-w-3xl">
            <h2 id="faq-title" className="text-3xl font-extrabold">
              Questions
            </h2>
            <div className="mt-6 divide-y divide-line border-y border-line">
              {content.faq.map(({ question, answer }) => (
                <details key={question} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                    {question}
                    <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-ink-muted transition-transform group-open:rotate-45" aria-hidden="true">
                      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                    </svg>
                  </summary>
                  <p className="mt-3 text-ink-muted">{answer}</p>
                </details>
              ))}
            </div>
            {settings.policies && (
              <p className="mt-8 text-sm leading-relaxed text-ink-muted">
                <span className="font-semibold text-ink">Booking policy. </span>
                {settings.policies}
              </p>
            )}
          </div></div>
        </section>
      )}

      {/* Mobile: keep the main action in reach. The footer leaves room for it (data-action-bar). */}
      <div data-action-bar="mobile" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 p-3 backdrop-blur sm:hidden">
        <Link href="/book" className={buttonStyles({ size: "lg", className: "w-full" })}>
          Book now
        </Link>
      </div>
    </main>
  );
}

/** Every bookable place or person across the offerings, once each, in catalog order. */
function uniqueResources(offerings: PublicOffering[]) {
  const seen = new Map<string, PublicOffering["resources"][number]>();
  for (const offering of offerings) for (const r of offering.resources) if (!seen.has(r.id)) seen.set(r.id, r);
  return [...seen.values()];
}

function JsonLd({ settings, nonce }: { settings: BusinessSettings; nonce?: string }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: settings.businessName,
    description: settings.tagline ?? undefined,
    url: process.env.NEXT_PUBLIC_APP_URL,
    telephone: settings.contactPhone ?? undefined,
    email: settings.contactEmail ?? undefined,
    address: settings.address ?? undefined,
    currenciesAccepted: settings.currency,
  };
  // "<" is escaped so admin-entered text can never close the script element.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: json }} />;
}

function SetupNeeded() {
  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-md flex-col justify-center gap-3 px-4">
      <h1 className="text-2xl font-bold">This site isn&apos;t set up yet</h1>
      <p className="text-ink-muted">
        The business settings are missing. If you run this site, apply the migrations and run the seed, then reload.
      </p>
    </main>
  );
}

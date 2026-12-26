import Link from "next/link";
import { headers } from "next/headers";
import { DayChart, type DayStay } from "@/components/booking/day-chart";
import { Icon, Photo, buttonStyles } from "@/components/ui";
import { amenityIcon } from "@/lib/amenity-icon";
import { type LocalDate, addDays, localDateOf } from "@/lib/dates";
import { dayMarks, dayPosition, splitStays, windowMinutes } from "@/lib/day-chart";
import { formatLocalDate, formatWeekdays } from "@/lib/display";
import { offeringCopy } from "@/lib/offering-copy";
import { coverPhoto, isPhotoUrl } from "@/lib/photos";
import { getPublicAvailability } from "@/server/data/availability";
import { type PublicOffering, listPublicOfferings } from "@/server/data/public";
import { type BusinessSettings, getSettingsOrNull } from "@/server/data/settings";
import { env } from "@/server/env";
import { reservaConfig } from "@reserva/config";

const LOCALE = reservaConfig.locale;
const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

/** The next few dates each offering can really be booked: real availability, up front. */
async function nextOpenDates(offerings: PublicOffering[], settings: BusinessSettings): Promise<Map<string, LocalDate[]>> {
  const today: LocalDate = localDateOf(new Date(), settings.timezone);
  const to = addDays(today, Math.min(settings.maxAdvanceDays, 30));
  const entries = await Promise.all(
    offerings.map(async ({ slug }) => {
      const availability = await getPublicAvailability({ offeringSlug: slug, from: today, to });
      const dates = new Set(availability?.options.map((o) => localDateOf(o.startAt, settings.timezone)));
      return [slug, [...dates].sort().slice(0, 3)] as const;
    }),
  );
  return new Map(entries);
}

const photoOf = (o: PublicOffering) => (isPhotoUrl(o.photoUrl) ? o.photoUrl : coverPhoto(o.resources.flatMap((r) => r.photos)));

function toDayStay(o: PublicOffering, dates: LocalDate[], settings: BusinessSettings): DayStay {
  const copy = offeringCopy(o, settings.currency, LOCALE);
  const weekdays = ALL_WEEKDAYS.filter((d) => !settings.weekendDays.includes(d));
  // The database guarantees WINDOW offerings have both times.
  const window = { startMinute: o.startMinute!, endMinute: o.endMinute!, endsNextDay: o.endsNextDay };
  return {
    slug: o.slug,
    name: o.name,
    schedule: copy.schedule,
    description: o.description,
    guests: copy.guests,
    photo: photoOf(o),
    position: dayPosition(window.startMinute, windowMinutes(window)),
    price: copy.price,
    prices: copy.weekendPrice
      ? [
          { days: formatWeekdays(weekdays, LOCALE), price: copy.price },
          { days: formatWeekdays(settings.weekendDays, LOCALE), price: copy.weekendPrice },
        ]
      : [{ days: "Every day", price: copy.price }],
    nextDates: dates.map((date) => ({ date, label: formatLocalDate(date, LOCALE, "short") })),
  };
}

export default async function HomePage() {
  const settings = await getSettingsOrNull();
  if (!settings) return <SetupNeeded />;

  const offerings = await listPublicOfferings();
  const openDates = await nextOpenDates(offerings, settings);
  const { content } = settings;
  const headline = content.hero?.headline ?? settings.tagline ?? settings.businessName;
  const subhead = content.hero?.subhead ?? reservaConfig.brand.description;
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const heroPhoto = isPhotoUrl(settings.heroImageUrl) ? settings.heroImageUrl : null;
  const { stays, others } = splitStays(offerings);
  const places = uniqueResources(offerings);
  const placesAreStaff = places.length > 0 && places.every((r) => r.type === "STAFF");
  const included = new Set(stays.map((o) => o.includedGuests));
  const sameGroup = included.size === 1 && [...included][0]! > 1 ? [...included][0] : null;

  return (
    <main>
      <JsonLd settings={settings} nonce={nonce} />

      {heroPhoto && <Photo src={heroPhoto} alt={settings.businessName} priority className="h-[34vh] max-h-72 min-h-48 w-full md:h-[42vh] md:max-h-[27rem]" />}

      <div className="mx-auto grid max-w-6xl gap-4 px-5 pt-7 pb-12 md:grid-cols-[1fr_auto] md:items-end md:gap-x-12 md:px-8 md:pt-10 md:pb-14">
        <h1 className="text-[2.125rem] md:col-span-2 md:text-[3.5rem]">{headline}</h1>
        <p className="max-w-xl text-lg text-ink-muted">{subhead}</p>
        <Link href="/book" className={buttonStyles({ size: "lg", className: "justify-self-start" })}>
          Book now
        </Link>
      </div>

      {offerings.length === 0 && (
        <p className="mx-auto max-w-6xl px-5 text-ink-muted md:px-8">Nothing is open for booking right now. Contact us and we&apos;ll help you directly.</p>
      )}

      {stays.length > 0 && (
        <section aria-labelledby="day-title">
          <div className="mx-auto mb-5 max-w-6xl px-5 md:px-8">
            <h2 id="day-title" className="text-3xl md:text-[2.5rem]">
              Which part of the day is yours?
            </h2>
            <p className="mt-1 text-ink-muted">
              Tap a stay to see it.{sameGroup ? ` Prices are for up to ${sameGroup} guests.` : ""}
            </p>
          </div>
          <DayChart
            stays={stays.map((o) => toDayStay(o, openDates.get(o.slug) ?? [], settings))}
            marks={dayMarks(LOCALE)}
            timeZone={settings.timezone}
            locale={LOCALE}
          />
        </section>
      )}

      {others.length > 0 && (
        <section aria-labelledby="offerings-title" className={`mx-auto max-w-6xl px-5 md:px-8 ${stays.length > 0 ? "pt-14" : ""}`}>
          <h2 id="offerings-title" className={stays.length > 0 ? "sr-only" : "mb-5 text-3xl md:text-[2.5rem]"}>
            {stays.length > 0 ? "Also here" : "Services and prices"}
          </h2>
          <ul className="border-t border-line">
            {others.map((o) => (
              <OfferingRow key={o.slug} offering={o} currency={settings.currency} next={openDates.get(o.slug)?.[0] ?? null} photo={photoOf(o)} />
            ))}
          </ul>
        </section>
      )}

      {places.some((r) => r.photos.some(isPhotoUrl)) && (
        <section aria-labelledby="places-title" className="mx-auto max-w-6xl px-5 pt-16 md:px-8">
          <h2 id="places-title" className="text-3xl md:text-[2.5rem]">
            {placesAreStaff ? "The team" : "The places"}
          </h2>
          {/* Three places: the main one large, the others stacked beside it. */}
          <ul className={`mt-6 grid gap-8 ${places.length === 3 && !placesAreStaff ? "md:grid-cols-[1.7fr_1fr]" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
            {places.map((place, i) => {
              const lead = i === 0 && places.length === 3 && !placesAreStaff;
              return (
                <li key={place.id} className={lead ? "flex flex-col md:row-span-2" : undefined}>
                  <Photo
                    src={coverPhoto(place.photos)}
                    alt=""
                    className={`w-full rounded-card ${lead ? "aspect-[3/2] md:aspect-auto md:min-h-0 md:flex-1 md:basis-96" : "aspect-[3/2]"}`}
                    fallback={
                      <span className="flex aspect-[3/2] w-full items-center justify-center rounded-card bg-surface-muted text-ink-muted">
                        <Icon name={place.type === "STAFF" ? "users" : "door"} className="size-8" />
                      </span>
                    }
                  />
                  <h3 className="mt-3 text-[1.375rem]">{place.name}</h3>
                  {place.capacity !== null && place.type === "SPACE" && <p>Up to {place.capacity} people</p>}
                  {place.description && <p className="text-ink-muted">{place.description}</p>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {offerings.length > 0 && <HowItWorks settings={settings} hasStays={stays.length > 0} />}

      <div className="mx-auto grid max-w-6xl gap-14 px-5 pt-16 md:grid-cols-2 md:gap-20 md:px-8">
        {content.amenities.length > 0 && (
          <section aria-labelledby="amenities-title">
            <h2 id="amenities-title" className="text-3xl">
              What&apos;s included
            </h2>
            <ul className="mt-4 grid border-b border-line sm:grid-cols-2 sm:gap-x-8">
              {content.amenities.map((item) => (
                <li key={item} className="flex items-center gap-3 border-t border-line py-3">
                  <Icon name={amenityIcon(item)} className="size-5 shrink-0 text-brand-ink" />
                  {item}
                </li>
              ))}
            </ul>
          </section>
        )}
        {(content.faq.length > 0 || settings.policies) && (
          <section aria-labelledby="faq-title">
            <h2 id="faq-title" className="text-3xl">
              Questions
            </h2>
            <div className="mt-4 divide-y divide-line border-y border-line">
              {[...content.faq, ...(settings.policies ? [{ question: "What is the booking policy?", answer: settings.policies }] : [])].map(({ question, answer }) => (
                <details key={question} className="group py-3.5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                    {question}
                    <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-ink-muted transition-transform group-open:rotate-45" aria-hidden="true">
                      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                    </svg>
                  </summary>
                  <p className="mt-2 text-ink-muted">{answer}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Phones: keep the main action in reach. The footer leaves room for it (data-action-bar). */}
      <div data-action-bar="mobile" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface p-3 md:hidden">
        <Link href="/book" className={buttonStyles({ size: "lg", className: "w-full" })}>
          Book now
        </Link>
      </div>
    </main>
  );
}

function OfferingRow({ offering, currency, next, photo }: { offering: PublicOffering; currency: string; next: LocalDate | null; photo: string | null }) {
  const copy = offeringCopy(offering, currency, LOCALE);
  return (
    <li className="grid gap-x-6 gap-y-3 border-b border-line py-5 sm:grid-cols-[1fr_auto] sm:items-center md:gap-x-10">
      <div className="flex items-start gap-4 sm:items-center">
        {photo && <Photo src={photo} alt="" className="aspect-[4/3] w-24 shrink-0 rounded-control sm:w-32" />}
        <div className="min-w-0">
          <h3 className="text-[1.375rem]">{offering.name}</h3>
          <p>{copy.schedule}</p>
          <p className="text-ink-muted">{[offering.description, copy.guests].filter(Boolean).join(" ")}</p>
          <p className="text-ink-muted">{next ? `Next open: ${formatLocalDate(next, LOCALE, "short")}` : "Fully booked for the next few weeks"}</p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-6 sm:justify-end">
        <p className="sm:text-right">
          <span className="num block text-2xl">{copy.price}</span>
          {copy.weekendPrice && <span className="block text-ink-muted">Weekends {copy.weekendPrice}</span>}
        </p>
        <Link href={`/book?offering=${offering.slug}`} className={buttonStyles({ variant: "secondary" })} aria-label={`Book ${offering.name}`}>
          Book
        </Link>
      </div>
    </li>
  );
}

const PAY_WITH = { paymongo: "GCash, Maya or card. ", stripe: "Pay by card. ", none: "" } as const;

function HowItWorks({ settings, hasStays }: { settings: BusinessSettings; hasStays: boolean }) {
  const percent = Number(settings.depositPercent);
  const steps = [
    { title: hasStays ? "Pick a stay and a date" : "Pick a service and a time", text: `You only see ${hasStays ? "dates" : "times"} that are really open.` },
    {
      title: percent >= 100 ? "Pay to confirm it" : percent === 50 ? "Pay half to hold it" : `Pay ${percent}% to hold it`,
      text: `${PAY_WITH[env().PAYMENT_PROVIDER]}We keep your booking for ${settings.holdMinutes} minutes while you pay.`,
    },
    { title: "Show your code", text: percent >= 100 ? "Give your booking code when you arrive." : "Give your booking code when you arrive, and pay the rest then." },
  ];
  return (
    <section aria-labelledby="how-title" className="mx-auto max-w-6xl px-5 pt-16 md:px-8">
      <h2 id="how-title" className="text-3xl md:text-[2.5rem]">
        How booking works
      </h2>
      <ol className="mt-6 grid gap-6 md:grid-cols-3 md:gap-10">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-4 border-t border-line pt-4">
            <span className="num text-2xl text-brand-ink" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <p className="font-semibold">{step.title}</p>
              <p className="text-ink-muted">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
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
      <h1 className="text-3xl">This site isn&apos;t set up yet</h1>
      <p className="text-ink-muted">
        The business settings are missing. If you run this site, apply the migrations and run the seed, then reload.
      </p>
    </main>
  );
}

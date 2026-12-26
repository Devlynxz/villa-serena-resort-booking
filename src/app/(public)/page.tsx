import Link from "next/link";
import { headers } from "next/headers";
import { Planner } from "@/components/booking/planner";
import { Icon, type IconName, Photo, buttonStyles, cn } from "@/components/ui";
import { amenityIcon } from "@/lib/amenity-icon";
import { formatWeekdays } from "@/lib/display";
import { formatMoney, money } from "@/lib/money";
import { offeringCopy } from "@/lib/offering-copy";
import { PHOTO_LICENSE, photoCredit } from "@/lib/photo-credit";
import { coverPhoto, isPhotoUrl } from "@/lib/photos";
import { type PublicOffering, listPublicOfferings } from "@/server/data/public";
import { type BusinessSettings, getSettingsOrNull } from "@/server/data/settings";
import { env } from "@/server/env";
import { reservaConfig } from "@reserva/config";
import { type FlowParams, flowOfferings, flowSelection, flowSettings, offeringPhoto } from "./book/flow";

const LOCALE = reservaConfig.locale;
const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

export default async function HomePage({ searchParams }: { searchParams: Promise<FlowParams> }) {
  const settings = await getSettingsOrNull();
  if (!settings) return <SetupNeeded />;

  const [offerings, params] = await Promise.all([listPublicOfferings(), searchParams]);
  const { content } = settings;
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const heroPhoto = isPhotoUrl(settings.heroImageUrl) ? settings.heroImageUrl : null;
  const places = uniqueResources(offerings);
  const staffed = places.length > 0 && places.every((r) => r.type === "STAFF");
  const flow = flowSettings(settings);
  const choices = flowOfferings(offerings, settings);
  // "See open dates" links carry the stay or place in the address and land on the calendar.
  const initial = flowSelection(choices, params, flow.today);

  return (
    <main>
      <JsonLd settings={settings} nonce={nonce} />

      <section className="on-navy relative isolate flex min-h-[37.5rem] items-end overflow-hidden bg-navy-2 text-white md:min-h-[min(38.75rem,76vh)] md:items-center">
        {heroPhoto && <Photo src={heroPhoto} alt="" priority className="absolute inset-x-0 top-0 -z-20 h-[19rem] bg-navy-2 md:h-full" imgClassName="object-[82%_70%] md:object-[50%_60%]" />}
        <div className="absolute inset-x-0 top-0 -z-10 h-[calc(19rem+2px)] bg-[linear-gradient(to_top,var(--navy-2)_2%,transparent_45%)] md:h-full md:bg-[linear-gradient(90deg,color-mix(in_oklab,var(--navy-2)_95%,transparent),color-mix(in_oklab,var(--navy-2)_85%,transparent)_30%,color-mix(in_oklab,var(--navy-2)_50%,transparent)_50%,transparent_74%)]" />
        <div className="wrap pt-[15.5rem] pb-10 md:py-16">
          <p className="text-lg">Welcome to {settings.businessName}</p>
          <h1 className="mt-2 max-w-[13em] text-[2.25rem] leading-[1.12] uppercase md:text-[clamp(2.25rem,4.5vw,3.75rem)]">
            {content.hero?.headline ?? settings.tagline ?? settings.businessName}
            {content.hero?.accent && <span className="block font-script text-[1.12em] leading-tight font-normal tracking-normal text-script normal-case">{content.hero.accent}</span>}
          </h1>
          <div className="mt-3.5 mb-4 h-0.5 w-14 bg-script" />
          <p className="max-w-[25rem] text-lg">{content.hero?.subhead ?? reservaConfig.brand.description}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-4">
            <Link href="#dates" className={buttonStyles()}>
              Book now <Icon name="arrowRight" className="size-5" />
            </Link>
            {places.length > 0 && (
              <Link href="#places" className="inline-flex min-h-12 items-center gap-3 font-semibold hover:underline">
                <span className="flex size-[2.9rem] items-center justify-center rounded-full border-2 border-white">
                  <Icon name={staffed ? "users" : "pin"} className="size-5" />
                </span>
                {staffed ? "Meet the team" : "See the places"}
              </Link>
            )}
          </div>
        </div>
      </section>
      <div className="banig" aria-hidden="true" />

      {(content.about || content.amenities.length > 0) && <About settings={settings} photo={[content.about?.photo, ...offerings.map(offeringPhoto)].find(isPhotoUrl) ?? null} />}

      {places.length > 0 && (
        <Band id="places" kicker={staffed ? "Our team" : "Our places"} title={staffed ? "Choose who you'd like" : "Choose the place that fits your group"}>
          <ul className="grid gap-x-7 gap-y-10 md:grid-cols-2 lg:gap-x-10 lg:gap-y-14">
            {places.map((place, i) => {
              // An odd one out leads, across the full width.
              const wide = i === 0 && places.length % 2 === 1;
              const cheapest = offerings.filter((o) => o.resources.some((r) => r.id === place.id)).sort((a, b) => money(a.basePrice).cmp(money(b.basePrice)))[0]!;
              return (
                <li key={place.id} className={cn("flex flex-col", wide && "md:col-span-2 md:grid md:grid-cols-[1.75fr_1fr] md:items-center md:gap-x-7 lg:gap-x-10")}>
                  <div className={cn("relative h-[15rem] shrink-0 overflow-hidden rounded-card sm:h-[20rem]", wide && "lg:h-[27rem]")}>
                    <Photo
                      src={coverPhoto(place.photos)}
                      alt=""
                      className="size-full"
                      fallback={
                        <span className="flex size-full items-center justify-center bg-surface-muted text-ink-muted">
                          <Icon name={staffed ? "users" : "door"} className="size-8" />
                        </span>
                      }
                    />
                  </div>
                  <div className={cn("flex flex-1 flex-col items-start pt-5", wide && "md:pt-0")}>
                    <h3 className={cn("text-[1.375rem]", wide && "lg:text-[1.75rem]")}>{place.name}</h3>
                    {place.capacity !== null && place.type === "SPACE" && (
                      <p className="mt-2 flex items-center gap-2 text-[0.9375rem] text-ink-muted">
                        <Icon name="users" className="size-5 text-bright" /> Up to {place.capacity} guests
                      </p>
                    )}
                    {place.description && <p className="mt-2 text-ink-muted">{place.description}</p>}
                    <p className={cn("pt-4 pb-4", !wide && "mt-auto")}>
                      from <b className="text-2xl text-brand-ink">{formatMoney(cheapest.basePrice, settings.currency, LOCALE, { wholeUnits: true })}</b> for {cheapest.name}
                    </p>
                    <Link href={`/?offering=${cheapest.slug}&resource=${place.id}#dates`} className={buttonStyles({ variant: "outline", size: "sm" })}>
                      See open dates<span className="sr-only"> for {place.name}</span>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </Band>
      )}

      {offerings.length > 0 && (
        <Band id="stays" pale kicker={staffed ? "Services and prices" : "Stays and prices"} title={staffed ? "What we do" : "Stay for the day, the night, or both"}>
          <ul className="grid gap-6 lg:grid-cols-2 lg:gap-7">
            {offerings.map((o) => (
              <Stay key={o.slug} offering={o} settings={settings} />
            ))}
          </ul>
        </Band>
      )}

      {content.nearby.length > 0 && <Nearby places={content.nearby} />}

      <section id="dates" className="wrap scroll-mt-4 py-12 max-sm:px-2 md:py-[4.75rem]" aria-label="Open dates">
        {choices.length > 0 ? (
          <Planner key={JSON.stringify(initial)} offerings={choices} settings={flow} initial={initial} />
        ) : (
          <p className="text-ink-muted">Nothing is open for booking right now. Contact us and we&apos;ll help you directly.</p>
        )}
      </section>

      <Band id="good" kicker="Good to know" title="Before you book" className="pt-0 md:pt-0">
        <dl className="mx-auto grid max-w-5xl gap-x-14 gap-y-7 md:grid-cols-2">
          {[{ question: "How do I pay?", answer: howToPay(settings) }, ...content.faq, ...(settings.policies ? [{ question: "What is the booking policy?", answer: settings.policies }] : [])].map(({ question, answer }) => (
            <div key={question}>
              <dt className="text-lg font-bold">{question}</dt>
              <dd className="mt-1 text-ink-muted">{answer}</dd>
            </div>
          ))}
        </dl>
      </Band>
    </main>
  );
}

const PAY_WITH = { paymongo: "with GCash, Maya or card", stripe: "by card", none: "to us directly" } as const;

function howToPay(settings: BusinessSettings): string {
  const percent = Number(settings.depositPercent);
  const now = percent >= 100 ? "in full" : percent === 50 ? "half" : `${percent}%`;
  const rest = percent >= 100 ? "Show your booking code when you arrive." : "Bring the rest when you arrive and show your booking code.";
  return `Pay ${now} ${PAY_WITH[env().PAYMENT_PROVIDER]} to confirm your booking. ${rest}`;
}

function Band({ id, kicker, title, pale = false, className = "", children }: { id: string; kicker: string; title: string; pale?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`py-12 md:py-[4.75rem] ${pale ? "bg-shallow" : ""} ${className}`}>
      <div className="wrap">
        <div className="mb-8 text-center">
          <p className="font-bold text-nipa">{kicker}</p>
          <h2 id={`${id}-title`}>{title}</h2>
          <div className="banig mx-auto mt-4 w-25" aria-hidden="true" />
        </div>
        {children}
      </div>
    </section>
  );
}

function About({ settings, photo }: { settings: BusinessSettings; photo: string | null }) {
  const { about, amenities } = settings.content;
  return (
    <section aria-labelledby="about-title" className="bg-shallow py-12 md:py-[4.75rem]">
      <div className={cn("wrap grid items-center gap-8 lg:gap-16", photo && "lg:grid-cols-[1.2fr_1fr]")}>
        <div>
          <p className="font-bold text-nipa">About us</p>
          <h2 id="about-title" className="mt-1.5 mb-4">
            {about?.heading ?? "What's included"}
          </h2>
          {about?.text && <p>{about.text}</p>}
          {amenities.length > 0 && (
            <ul aria-label="Included" className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
              {amenities.map((item) => (
                <li key={item} className="flex items-center gap-3 leading-tight font-bold">
                  <Icon name={amenityIcon(item)} className="size-8 shrink-0 text-bright" />
                  {item}
                </li>
              ))}
            </ul>
          )}
        </div>
        {photo && (
          <div className="relative h-72 overflow-hidden rounded-card sm:h-96 lg:h-[32rem]">
            <Photo src={photo} alt="" className="size-full" />
          </div>
        )}
      </div>
    </section>
  );
}

function Nearby({ places }: { places: BusinessSettings["content"]["nearby"] }) {
  return (
    <Band id="nearby" kicker="Around us" title="Places to see nearby">
      <ul className="grid gap-x-7 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
        {places.map((p) => {
          const credit = photoCredit(p.photo);
          return (
            <li key={p.name} className="border-t-[3px] border-straw pt-4">
              {isPhotoUrl(p.photo) && <Photo src={p.photo} alt="" className="mb-4 h-52 w-full rounded-card" />}
              <h3 className="text-xl">{p.name}</h3>
              <p className="mt-1 text-ink-muted">{p.text}</p>
              {credit && (
                <p className="mt-2 text-sm text-ink-muted">
                  Photo:{" "}
                  <a href={credit.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                    {credit.author}
                  </a>
                  ,{" "}
                  <a href={PHOTO_LICENSE.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                    {PHOTO_LICENSE.name}
                  </a>
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </Band>
  );
}

/** Sun, moon or a full clock: what part of the day the stay fills. Big groups are events. */
function stayIcon(o: PublicOffering): IconName {
  if (o.mode === "SLOT") return "clock";
  if (o.includedGuests >= 50) return "music";
  if (!o.endsNextDay) return "sun";
  return o.startMinute! < 17 * 60 ? "clock" : "moon";
}

function Stay({ offering, settings }: { offering: PublicOffering; settings: BusinessSettings }) {
  const copy = offeringCopy(offering, settings.currency, LOCALE);
  const weekdays = ALL_WEEKDAYS.filter((d) => !settings.weekendDays.includes(d));
  const prices = copy.weekendPrice
    ? [
        { days: formatWeekdays(weekdays, LOCALE), price: copy.price },
        { days: formatWeekdays(settings.weekendDays, LOCALE), price: copy.weekendPrice },
      ]
    : [{ days: "Every day", price: copy.price }];
  return (
    <li className="grid overflow-hidden rounded-card bg-surface sm:grid-cols-[1fr_1.15fr]">
      <div className="relative h-52 bg-surface-muted sm:h-auto sm:min-h-[19rem]">
        <Photo src={offeringPhoto(offering)} alt="" className="absolute inset-0" />
        <span className="absolute top-3 left-3 flex size-12 items-center justify-center rounded-full bg-brand text-brand-contrast">
          <Icon name={stayIcon(offering)} className="size-6" />
        </span>
      </div>
      <div className="p-4 sm:p-5">
        <h3 className="text-xl">{offering.name}</h3>
        <p>{copy.schedule}</p>
        <dl className="mt-3 mb-1.5 grid gap-x-4 gap-y-0.5 sm:grid-cols-[auto_1fr]">
          {prices.map((p) => (
            <div key={p.days} className="contents">
              <dt className="text-ink-muted">{p.days}</dt>
              <dd className="font-bold text-brand-ink">{p.price}</dd>
            </div>
          ))}
        </dl>
        <p className="text-ink-muted">
          {offering.includedGuests > 1 && `For ${offering.includedGuests} guests. `}
          {copy.guests}
        </p>
        <Link href={`/?offering=${offering.slug}#dates`} className="link text-brand-ink">
          See open dates<span className="sr-only"> for {offering.name}</span>
        </Link>
      </div>
    </li>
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
    <main className="mx-auto flex min-h-[60dvh] max-w-md flex-col justify-center gap-3 px-5">
      <h1>This site isn&apos;t set up yet</h1>
      <p className="text-ink-muted">
        The business settings are missing. If you run this site, apply the migrations and run the seed, then reload.
      </p>
    </main>
  );
}

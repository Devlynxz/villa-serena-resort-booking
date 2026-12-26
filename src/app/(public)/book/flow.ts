import "server-only";
import type { FlowOffering, FlowSelection, FlowSettings } from "@/components/booking/types";
import { pickResource } from "@/lib/capacity";
import { addDays, isValidLocalDate, localDateOf } from "@/lib/dates";
import { offeringCopy } from "@/lib/offering-copy";
import { coverPhoto, isPhotoUrl } from "@/lib/photos";
import type { PublicOffering } from "@/server/data/public";
import type { BusinessSettings } from "@/server/data/settings";
import { isDemo } from "@/server/demo";
import { env } from "@/server/env";
import { reservaConfig } from "@reserva/config";

// What the server hands the two booking steps, shared by the front page, /book and /book/details.

export type FlowParams = Record<string, string | string[] | undefined>;

const LOCALE = reservaConfig.locale;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export const offeringPhoto = (o: PublicOffering) => (isPhotoUrl(o.photoUrl) ? o.photoUrl : coverPhoto(o.resources.flatMap((r) => r.photos)));

export function flowOfferings(offerings: PublicOffering[], settings: BusinessSettings): FlowOffering[] {
  return offerings.map((o) => {
    const copy = offeringCopy(o, settings.currency, LOCALE);
    return {
      slug: o.slug,
      name: o.name,
      mode: o.mode,
      schedule: copy.schedule,
      guests: copy.guests,
      includedGuests: o.includedGuests,
      maxGuests: o.maxGuests,
      photo: offeringPhoto(o),
      resources: o.resources.map((r) => ({ id: r.id, name: r.name, type: r.type, photo: coverPhoto(r.photos), capacity: r.capacity })),
    };
  });
}

export function flowSettings(settings: BusinessSettings): FlowSettings {
  const today = localDateOf(new Date(), settings.timezone);
  return {
    businessName: settings.businessName,
    timeZone: settings.timezone,
    locale: LOCALE,
    today,
    lastBookableDate: addDays(today, settings.maxAdvanceDays),
    holdMinutes: settings.holdMinutes,
    policies: settings.policies,
    paymentsEnabled: env().PAYMENT_PROVIDER !== "none",
    demo: isDemo(),
  };
}

/** The choices in the address (a "See open dates" link, a refresh, a shared link): only values that exist. */
export function flowSelection(offerings: FlowOffering[], params: FlowParams, today: string): FlowSelection {
  const offering = offerings.find((o) => o.slug === one(params.offering)) ?? null;
  if (!offering) return { offering: null, resource: "any", guests: 1, date: null, time: null };
  const asked = Number(one(params.guests));
  const guests = Math.min(offering.maxGuests, Math.max(1, Number.isInteger(asked) && asked > 0 ? asked : offering.includedGuests));
  const date = one(params.date);
  const time = one(params.time);
  return {
    offering: offering.slug,
    resource: pickResource(offering.resources, one(params.resource), guests),
    guests,
    date: date && isValidLocalDate(date) && date >= today ? date : null,
    time: time && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : null,
  };
}

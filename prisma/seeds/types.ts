import type { LocalDate } from "@/lib/dates";

// Declarative shape of a seed preset. Keys (not ids) connect the pieces; the seed
// runner turns them into rows and slugs.

export type SeedResource = {
  key: string;
  name: string;
  type: "SPACE" | "STAFF";
  description: string;
  capacity?: number;
  /** A file in public/demo/<preset>/, e.g. "/demo/resort/pool-villa.jpg". */
  photo?: string;
};

type SeedOfferingBase = {
  key: string;
  name: string;
  description: string;
  resourceKeys: string[];
  bufferMin: number;
  basePrice: string;
  weekendPrice?: string;
  includedGuests: number;
  maxGuests: number;
  extraGuestFee?: string;
  /** A file in public/demo/<preset>/. */
  photo?: string;
};

export type SeedOffering =
  | (SeedOfferingBase & { mode: "WINDOW"; start: string; end: string })
  | (SeedOfferingBase & { mode: "SLOT"; durationMin: number; slotStepMin: number });

export type SeedHours = { resourceKey: string | null; weekdays: number[]; open: string; close: string };

export type SeedOverride = {
  label: string;
  startDate: LocalDate;
  endDate: LocalDate;
  multiplier?: string;
  fixedPrice?: string;
  offeringKey?: string;
  resourceKey?: string;
};

/**
 * A booking placed on a day near today, so the site never looks empty. "deposit-paid" was
 * booked online; "waiting-for-deposit" came by message and has no countdown.
 */
export type SeedStay = { offeringKey: string; resourceKey: string; dayOffset: number; booked: "deposit-paid" | "waiting-for-deposit" };

export type SeedBlock = { resourceKey: string | null; dayOffset: number; reason: string };

export type SeedPresetDefinition = {
  settings: {
    businessName: string;
    tagline: string;
    brandColor: string;
    currency: string;
    timezone: string;
    depositPercent: string;
    holdMinutes: number;
    weekendDays: number[];
    leadTimeMin: number;
    maxAdvanceDays: number;
    contactEmail: string;
    contactPhone: string;
    address: string;
    policies: string;
    /** Landing page hero photo, a file in public/demo/<preset>/. */
    heroImageUrl?: string;
    /** The business's logo and 512 × 512 app icon, public/demo/<preset>/logo.png and icon.png. */
    logoUrl?: string;
    iconUrl?: string;
    /** The small "Powered by Reserva" line. Shown unless false. */
    showPoweredBy?: boolean;
    content: {
      hero: { headline: string; subhead: string; accent?: string };
      about?: { heading: string; text: string; photo?: string };
      amenities: string[];
      /** Real places close by. */
      nearby?: Array<{ name: string; text: string; photo?: string }>;
      faq: Array<{ question: string; answer: string }>;
    };
  };
  resources: SeedResource[];
  offerings: SeedOffering[];
  hours: SeedHours[];
  /** Built from "today" so the demo always has a current season. */
  overrides: (today: LocalDate) => SeedOverride[];
  blocks: SeedBlock[];
  /** Placed first; random sample bookings fill in around them. */
  stays: SeedStay[];
  users: { admin: { name: string; email: string }; staff: { name: string; email: string } };
  customers: string[];
};

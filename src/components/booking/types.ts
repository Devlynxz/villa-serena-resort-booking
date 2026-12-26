// Props the server hands the booking steps. Everything here is public information;
// prices arrive pre-formatted so the client never does money math.

export type FlowResource = {
  id: string;
  name: string;
  type: "SPACE" | "STAFF";
  photo: string | null;
  /** How many people it holds; null when the owner set no limit. */
  capacity: number | null;
};

export type FlowOffering = {
  slug: string;
  name: string;
  mode: "WINDOW" | "SLOT";
  schedule: string;
  guests: string;
  includedGuests: number;
  maxGuests: number;
  /** Trusted cover photo URL (see lib/photos), if any. */
  photo: string | null;
  resources: FlowResource[];
};

export type FlowSettings = {
  businessName: string;
  timeZone: string;
  locale: string;
  today: string;
  lastBookableDate: string;
  holdMinutes: number;
  policies: string | null;
  paymentsEnabled: boolean;
  /** A demo site: asks people not to type real details. */
  demo: boolean;
};

export type AvailabilityOption = { resourceId: string; startAt: string; endAt: string };

export type FlowSelection = {
  offering: string | null;
  resource: string;
  guests: number;
  date: string | null;
  time: string | null;
};

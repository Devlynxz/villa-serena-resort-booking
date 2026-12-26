import { Badge, type BadgeTone } from "@/components/ui";
import type { BookingStatus } from "@/lib/booking-status";

export const STATUS_LABEL: Record<BookingStatus, string> = {
  PENDING_PAYMENT: "Waiting for deposit",
  CONFIRMED: "Confirmed",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
  NO_SHOW: "Did not arrive",
};

const TONE: Record<BookingStatus, BadgeTone> = {
  PENDING_PAYMENT: "warning",
  CONFIRMED: "success",
  EXPIRED: "neutral",
  CANCELLED: "danger",
  COMPLETED: "info",
  NO_SHOW: "neutral",
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <Badge tone={TONE[status]}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}

const METHOD_LABEL: Record<string, string> = { cash: "Cash", bank_transfer: "Bank transfer", gcash: "GCash", maya: "Maya", paymaya: "Maya", card: "Card", other: "Other" };
/** Providers send their own method names; unknown ones are shown as they come. */
export const methodLabel = (method: string) => METHOD_LABEL[method] ?? method.replaceAll("_", " ");

export const PROVIDER_LABEL = { PAYMONGO: "PayMongo", STRIPE: "Stripe", MANUAL: "At the desk" } as const;

export const SOURCE_LABEL = { ONLINE: "Online", WALK_IN: "Walk-in", MESSAGE: "Message" } as const;

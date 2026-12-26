"use client";

import { useEffect, useState } from "react";
import { type BookingPreviewDTO, previewBookingAction } from "@/server/actions/booking";
import type { FlowOffering, FlowSelection } from "./types";

export type Failure = { message: string; code?: string };

export const selectionRequest = (offering: FlowOffering, s: FlowSelection) => ({
  offeringSlug: offering.slug,
  resourceId: s.resource,
  date: s.date!,
  ...(offering.mode === "SLOT" ? { startTime: s.time! } : {}),
  guestCount: s.guests,
});

export const hasWhen = (offering: FlowOffering, s: FlowSelection) => Boolean(s.date && (offering.mode === "WINDOW" || s.time));

/** The choices as a link, without anything personal: shareable and safe to refresh. */
export function selectionQuery(s: FlowSelection): string {
  const params = new URLSearchParams();
  if (s.offering) params.set("offering", s.offering);
  if (s.resource !== "any") params.set("resource", s.resource);
  params.set("guests", String(s.guests));
  if (s.date) params.set("date", s.date);
  if (s.time) params.set("time", s.time);
  return params.toString();
}

/** The server's price for the current choice, once there's a date. Refetched when the choice changes. */
export function usePreview(offering: FlowOffering, selection: FlowSelection): { preview: BookingPreviewDTO | null; error: Failure | null } {
  const key = hasWhen(offering, selection) ? JSON.stringify(selectionRequest(offering, selection)) : null;
  const [result, setResult] = useState<{ key: string; preview: BookingPreviewDTO | null; error: Failure | null } | null>(null);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const r = await previewBookingAction(JSON.parse(key));
      if (!cancelled) setResult({ key, preview: r.ok ? r.data : null, error: r.ok ? null : { message: r.error, code: r.code } });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key]);

  return result && result.key === key ? result : { preview: null, error: null };
}

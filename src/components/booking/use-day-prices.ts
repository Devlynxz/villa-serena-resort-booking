"use client";

import { useEffect, useState } from "react";

export type DayPrice = { resourceId: string; date: string; total: string; special: boolean };

/**
 * What each date costs for this group, keyed `resourceId|date`. Null until the prices for
 * exactly this choice arrive, so a date never shows another group's price. The calendar works
 * without them: the total is always priced again before anyone pays.
 */
export function useDayPrices(offering: string | null, guests: number, from: string, to: string): Map<string, DayPrice> | null {
  const key = `${offering}|${guests}|${from}|${to}`;
  const [result, setResult] = useState<{ key: string; prices: Map<string, DayPrice> } | null>(null);

  useEffect(() => {
    if (!offering || from > to) return;
    const controller = new AbortController();
    // Tapping + ten times asks once.
    const timer = setTimeout(async () => {
      try {
        const query = new URLSearchParams({ offering, guests: String(guests), from, to });
        const response = await fetch(`/api/prices?${query}`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) return;
        const { prices } = (await response.json()) as { prices: DayPrice[] };
        setResult({ key, prices: new Map(prices.map((p) => [`${p.resourceId}|${p.date}`, p])) });
      } catch {
        // Offline or replaced by a newer request: dates still show without prices.
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, offering, guests, from, to]);

  return result?.key === key ? result.prices : null;
}

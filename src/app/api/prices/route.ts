import { type NextRequest, NextResponse } from "next/server";
import { dayPricesQuerySchema } from "@/lib/validation";
import { getDayPrices } from "@/server/data/availability";
import { rateLimit } from "@/server/rate-limit";
import { clientIpFrom } from "@/server/request";
import { reservaConfig } from "@reserva/config";

// GET /api/prices?offering=<slug>&guests=10&from=YYYY-MM-DD&to=YYYY-MM-DD
// Public. What each date costs, open or not: it says nothing about bookings.

export async function GET(request: NextRequest) {
  const parsed = dayPricesQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid query." }, { status: 400 });
  }
  const limit = await rateLimit("dayPrices", clientIpFrom(request.headers));
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
  }
  const { offering, ...query } = parsed.data;
  const prices = await getDayPrices({ offeringSlug: offering, ...query }, reservaConfig.locale);
  if (!prices) return NextResponse.json({ error: "Unknown package." }, { status: 404 });
  return NextResponse.json({ prices }, { headers: { "Cache-Control": "no-store" } });
}

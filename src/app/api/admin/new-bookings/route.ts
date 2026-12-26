import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { formatClock, formatShortDate } from "@/lib/display";
import { formatMoney } from "@/lib/money";
import { onlineBookingEvents } from "@/server/data/admin-bookings";
import { getSettings } from "@/server/data/settings";
import { AuthorizationError, assertArea } from "@/server/session";
import { reservaConfig } from "@reserva/config";

// GET /api/admin/new-bookings?since=ISO — ADMIN and STAFF. Polled by the admin shell.

const query = z.object({ since: z.iso.datetime() });
const DAY_MS = 86_400_000;

export async function GET(request: NextRequest) {
  try {
    await assertArea("bookings", request.headers);
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.reason === "signed_out" ? 401 : 403 });
    }
    throw error;
  }
  const parsed = query.safeParse({ since: request.nextUrl.searchParams.get("since") });
  if (!parsed.success) return NextResponse.json({ error: "Use ?since= with an ISO time." }, { status: 400 });

  // A tab left asleep for a week shouldn't replay the whole week.
  const since = new Date(Math.max(Date.parse(parsed.data.since), Date.now() - DAY_MS));
  const [events, { timezone: tz }] = await Promise.all([onlineBookingEvents(since), getSettings()]);
  const locale = reservaConfig.locale;
  const body = {
    cursor: (events.at(-1)?.createdAt ?? since).toISOString(),
    notices: events.map((e) => ({
      id: e.id,
      bookingId: e.bookingId,
      title: `${e.paid ? "Booked and paid" : "New booking"}: ${e.customerName}`,
      detail:
        `${e.offeringName}, ${formatShortDate(e.startAt, tz, locale)}, ${formatClock(e.startAt, tz, locale)}. ` +
        (e.paid ? `${formatMoney(e.amountPaid, e.currency, locale)} paid.` : "Waiting for the deposit."),
    })),
  };
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Notice = { id: string; bookingId: string; title: string; detail: string };

const EVERY_MS = 20_000;

/**
 * Tells staff about website bookings as they come in, on any admin page. Asks the server
 * every 20 seconds while the tab is visible and refreshes the page when there's news.
 */
export function BookingNotices({ since }: { since: string }) {
  const router = useRouter();
  const cursor = useRef(since);
  const seen = useRef(new Set<string>());
  const [notices, setNotices] = useState<Notice[]>([]);

  useEffect(() => {
    let stopped = false;
    const check = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch(`/api/admin/new-bookings?since=${encodeURIComponent(cursor.current)}`, { cache: "no-store" });
        // Signed out elsewhere: stop asking. The next click lands on the sign-in page.
        if (response.status === 401 || response.status === 403) return clearInterval(timer);
        if (!response.ok || stopped) return;
        const body = (await response.json()) as { cursor: string; notices: Notice[] };
        cursor.current = body.cursor;
        const fresh = body.notices.filter((n) => !seen.current.has(n.id));
        if (fresh.length === 0) return;
        fresh.forEach((n) => seen.current.add(n.id));
        // The latest word on each booking replaces the earlier one ("waiting" → "paid").
        setNotices((old) => [...old.filter((o) => !fresh.some((n) => n.bookingId === o.bookingId)), ...fresh].slice(-3));
        router.refresh();
      } catch {
        // Offline for a moment: the next check picks it up.
      }
    };
    const timer = setInterval(check, EVERY_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router]);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-20 z-40 grid justify-items-end gap-2 lg:right-6 lg:bottom-6 lg:left-auto">
      {notices.map((n) => (
        <div key={n.id} className="anim-rise pointer-events-auto w-full max-w-sm rounded-card bg-leaf p-4 text-white shadow-[0_12px_32px_rgb(23_56_47/0.25)] dark:border dark:border-line">
          <p className="font-semibold">{n.title}</p>
          <p>{n.detail}</p>
          <p className="mt-1 flex gap-5 font-semibold">
            <Link href={`/admin/bookings/${n.bookingId}`} className="py-1 underline underline-offset-4" onClick={() => setNotices((all) => all.filter((x) => x.id !== n.id))}>
              See the booking
            </Link>
            <button type="button" className="py-1 underline underline-offset-4" onClick={() => setNotices((all) => all.filter((x) => x.id !== n.id))}>
              Dismiss
            </button>
          </p>
        </div>
      ))}
    </div>
  );
}

import Link from "next/link";
import { isDemo } from "@/server/demo";

/** Shown on every page of a demo deployment, so nobody mistakes it for a real business. */
export function DemoBanner({ businessName }: { businessName: string }) {
  if (!isDemo()) return null;
  return (
    <div role="region" aria-label="Demo notice" className="bg-[#e4e7ec] text-[0.9375rem] print:hidden">
      <div className="wrap flex flex-wrap items-center justify-between gap-x-4 py-1">
        <p>
          Demo site. {businessName} isn&apos;t a real place, its photos are samples, and no real money is taken.
        </p>
        <p className="flex gap-4 font-semibold">
          <Link href="/" className="inline-flex min-h-10 items-center underline underline-offset-4">
            Guest site
          </Link>
          <Link href="/admin" className="inline-flex min-h-10 items-center underline underline-offset-4">
            Staff side
          </Link>
        </p>
      </div>
    </div>
  );
}

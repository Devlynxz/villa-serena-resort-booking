import Link from "next/link";
import { isDemo } from "@/server/demo";

/** Shown on every page of a demo deployment, so nobody mistakes it for a real business. */
export function DemoBanner({ businessName }: { businessName: string }) {
  if (!isDemo()) return null;
  return (
    <div role="region" aria-label="Demo notice" className="bg-leaf text-[0.8125rem] text-white print:hidden">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 px-5 py-1.5 md:px-8">
        <p>
          Demo site. {businessName} isn&apos;t a real place, and no real money is taken.
        </p>
        <p className="flex gap-4 font-semibold">
          <Link href="/" className="py-1 underline underline-offset-4">
            Guest site
          </Link>
          <Link href="/admin" className="py-1 underline underline-offset-4">
            Staff side
          </Link>
        </p>
      </div>
    </div>
  );
}

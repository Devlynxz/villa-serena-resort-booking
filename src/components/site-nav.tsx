"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icon, cn } from "@/components/ui";

export type SiteLink = { href: string; label: string };

/** The guest site's main links: a row on laptops, a menu below that. */
export function SiteNav({ links }: { links: SiteLink[] }) {
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const current = (href: string) => (href === pathname ? ("page" as const) : undefined);

  // Close the menu on a tap outside it, or Escape.
  useEffect(() => {
    const close = (event: Event) => {
      const el = menu.current;
      if (!el?.open) return;
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !el.contains(event.target as Node)) el.open = false;
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <>
      <nav aria-label="Main" className="hidden items-center gap-5 lg:flex xl:gap-7">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={current(l.href)}
            className={cn("flex min-h-11 items-center border-y-2 border-transparent font-semibold whitespace-nowrap hover:border-b-brand hover:text-brand-ink", current(l.href) && "border-b-brand text-brand-ink")}
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <details ref={menu} className="relative order-last lg:hidden">
        <summary aria-label="Menu" className="flex size-12 list-none items-center justify-center rounded-control border-[1.5px] border-line [&::-webkit-details-marker]:hidden">
          <Icon name="menu" className="size-6" />
        </summary>
        <nav aria-label="Main" className="absolute top-[calc(100%+0.5rem)] right-0 z-30 w-60 rounded-card bg-surface p-2.5 shadow-[0_14px_40px_rgb(4_20_47/0.22)]">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={current(l.href)}
              onClick={() => (menu.current!.open = false)}
              className={cn("flex min-h-12 items-center rounded-control px-3.5 font-semibold hover:bg-shallow", current(l.href) && "text-brand-ink")}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </details>
    </>
  );
}

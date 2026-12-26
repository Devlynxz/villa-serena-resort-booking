"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cn } from "@/components/ui";
import type { AdminArea } from "@/lib/permissions";

export type NavItem = { href: string; label: string; area: AdminArea };

/**
 * The daily pages first, the set-up pages after. A sidebar on laptops; on phones a bar along
 * the bottom with the daily pages, and the rest under "More".
 */
export function AdminNav({ daily, setup }: { daily: NavItem[]; setup: NavItem[] }) {
  const pathname = usePathname();
  const moreRef = useRef<HTMLDetailsElement>(null);

  // The longest matching path wins, so "Add" doesn't also light up "Bookings".
  const active = [...daily, ...setup]
    .filter((i) => (i.href === "/admin" ? pathname === "/admin" : pathname === i.href || pathname.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const current = (href: string) => (href === active ? ("page" as const) : undefined);

  useEffect(() => {
    if (moreRef.current) moreRef.current.open = false;
  }, [pathname]);

  const side = (item: NavItem) => (
    <li key={item.href}>
      <Link
        href={item.href}
        aria-current={current(item.href)}
        className={cn(
          "flex min-h-10 items-center rounded-control px-3 font-semibold",
          item.href === active ? "bg-brand-soft text-brand-ink shadow-[inset_3px_0_0_var(--brand)]" : "text-ink-muted hover:bg-surface-muted hover:text-ink",
        )}
      >
        {item.label}
      </Link>
    </li>
  );
  const tab = (on: boolean) => cn("flex h-14 w-full cursor-pointer items-center justify-center text-sm font-semibold", on ? "text-brand-ink shadow-[inset_0_3px_0_var(--brand)]" : "text-ink-muted");
  const inMore = setup.some((i) => i.href === active);

  return (
    <>
      <nav aria-label="Staff" className="hidden lg:block">
        <ul className="space-y-0.5">{daily.map(side)}</ul>
        <p className="mt-6 mb-1 px-3 text-sm text-ink-muted">Set up</p>
        <ul className="space-y-0.5">{setup.map(side)}</ul>
      </nav>

      <nav aria-label="Staff" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="mx-auto flex max-w-3xl">
          {daily.map((item) => (
            <li key={item.href} className="flex-1">
              <Link href={item.href} aria-current={current(item.href)} className={tab(item.href === active)}>
                {item.label}
              </Link>
            </li>
          ))}
          <li className="flex-1">
            <details ref={moreRef} className="group">
              <summary className={cn(tab(inMore), "list-none [&::-webkit-details-marker]:hidden")}>More</summary>
              <ul className="absolute right-2 bottom-full mb-2 w-60 rounded-card border border-line-strong bg-surface p-2 shadow-[0_12px_32px_rgb(15_22_48/0.2)]">{setup.map(side)}</ul>
            </details>
          </li>
        </ul>
      </nav>
    </>
  );
}

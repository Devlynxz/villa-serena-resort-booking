"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/components/ui";
import type { AdminArea } from "@/lib/permissions";

export type NavItem = { href: string; label: string; area: AdminArea };

const isUnder = (pathname: string, href: string) => pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));

/** The main pages, plus "Set up" for everything that changes rarely: along the top, or a bar at the bottom on phones. */
export function AdminNav({ daily, setup, place }: { daily: NavItem[]; setup: NavItem[]; place: "top" | "bottom" }) {
  const pathname = usePathname();
  const links = [
    ...daily.map((i) => ({ href: i.href, label: i.label, on: isUnder(pathname, i.href) })),
    ...(setup[0] ? [{ href: setup[0].href, label: "Set up", on: setup.some((i) => isUnder(pathname, i.href)) }] : []),
  ];

  if (place === "top") {
    return (
      <nav aria-label="Staff" className="hidden items-center md:flex">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={l.on ? "page" : undefined}
            className={cn("flex min-h-[4.25rem] items-center px-3 font-semibold whitespace-nowrap lg:px-4", l.on ? "bg-brand text-brand-contrast" : "hover:bg-white/10")}
          >
            {l.label}
          </Link>
        ))}
      </nav>
    );
  }
  return (
    <nav aria-label="Staff" className="fixed inset-x-0 bottom-0 z-40 flex bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_18px_rgb(4_20_47/0.15)] md:hidden">
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={l.on ? "page" : undefined}
          className={cn("flex min-h-[3.75rem] flex-auto items-center justify-center px-1 text-[0.9375rem] font-bold", l.on && "bg-brand text-brand-contrast")}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

/** Set-up pages get a menu beside them (above, on phones). Every other page fills the width. */
export function SetupFrame({ items, account, children }: { items: NavItem[]; account: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  if (!items.some((i) => isUnder(pathname, i.href))) return children;
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[12.5rem_minmax(0,1fr)] lg:gap-14">
      <nav aria-label="Set up" className="flex min-w-0 gap-0.5 overflow-x-auto lg:sticky lg:top-6 lg:block">
        {items.map((i) => {
          const on = isUnder(pathname, i.href);
          return (
            <Link
              key={i.href}
              href={i.href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "flex min-h-[2.875rem] items-center rounded-control px-3.5 font-semibold whitespace-nowrap hover:bg-shallow",
                on && "bg-shallow shadow-[inset_0_-4px_0_var(--brand)] lg:shadow-[inset_4px_0_0_var(--brand)]",
              )}
            >
              {i.label}
            </Link>
          );
        })}
      </nav>
      <div className="min-w-0">
        {children}
        <div className="mt-10 border-t border-line pt-4 lg:hidden">{account}</div>
      </div>
    </div>
  );
}

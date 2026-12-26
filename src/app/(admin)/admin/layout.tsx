import Link from "next/link";
import { AdminNav, SetupFrame, type NavItem } from "@/components/admin/admin-nav";
import { BookingNotices } from "@/components/admin/booking-notices";
import { BusinessBrand } from "@/components/brand/business-brand";
import { brandMark } from "@/lib/brand-assets";
import { canAccess } from "@/lib/permissions";
import { getSettingsOrNull } from "@/server/data/settings";
import { requireArea } from "@/server/session";
import { reservaConfig } from "@reserva/config";
import { SignOutButton } from "./sign-out-button";

const DAILY: NavItem[] = [
  { href: "/admin", label: "Today", area: "dashboard" },
  { href: "/admin/calendar", label: "Calendar", area: "calendar" },
  { href: "/admin/bookings", label: "Bookings", area: "bookings" },
  { href: "/admin/reports", label: "Money", area: "reports" },
];
const SETUP: NavItem[] = [
  { href: "/admin/resources", label: "Places", area: "resources" },
  { href: "/admin/offerings", label: "Stays and prices", area: "offerings" },
  { href: "/admin/pricing", label: "Special rates", area: "pricing" },
  { href: "/admin/blocked", label: "Blocked dates", area: "blocked" },
  { href: "/admin/hours", label: "Opening hours", area: "hours" },
  { href: "/admin/team", label: "Team", area: "team" },
  { href: "/admin/settings", label: "Settings", area: "settings" },
];

// Every admin page sits behind this check. Pages ALSO call requireArea() for their own
// area (layouts don't re-run on client navigation), and every action checks again.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireArea("dashboard");
  const settings = await getSettingsOrNull();
  // Staff never see links to owner-only areas (the pages 404 for them anyway).
  const visible = (items: NavItem[]) => items.filter((i) => canAccess(session.role, i.area));

  const daily = visible(DAILY);
  const setup = visible(SETUP);
  const account = (
    <>
      <p>
        {session.name}, {session.role === "ADMIN" ? "owner" : "staff"}
      </p>
      <p className="flex gap-4">
        <Link href="/" className="font-semibold underline underline-offset-4">
          View site
        </Link>
        <SignOutButton />
      </p>
    </>
  );

  return (
    <div className="staff pb-20 md:pb-0">
      <header className="on-navy bg-navy-2 text-white">
        <div className="wrap flex min-h-[3.75rem] items-center gap-3 md:min-h-[4.25rem] lg:gap-6">
          <Link href="/admin" className="mr-auto min-w-0">
            {/* The icon, not the logo: logos are drawn for light backgrounds. */}
            <BusinessBrand
              mark={brandMark({ businessName: settings?.businessName ?? reservaConfig.brand.name, logoUrl: null, iconUrl: settings?.iconUrl ?? null })}
              className="[&>img]:size-9 [&>span]:line-clamp-1 [&>span]:text-lg md:max-lg:[&>span]:hidden"
            />
          </Link>
          <AdminNav daily={daily} setup={setup} place="top" />
          <div className="hidden text-right text-[0.9375rem] leading-snug xl:block">{account}</div>
          <Link href="/admin/bookings/new" className="flex min-h-11 shrink-0 items-center rounded-control bg-surface px-4 font-bold whitespace-nowrap text-ink hover:bg-water">
            Add a booking
          </Link>
        </div>
        <div className="banig" aria-hidden="true" />
      </header>
      <main id="main" className="wrap pt-7 pb-16 md:pt-9">
        <SetupFrame items={setup} account={account}>
          {children}
        </SetupFrame>
      </main>
      <AdminNav daily={daily} setup={setup} place="bottom" />
      <BookingNotices since={new Date().toISOString()} />
    </div>
  );
}

import Link from "next/link";
import { AdminNav, type NavItem } from "@/components/admin/admin-nav";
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
  { href: "/admin/bookings/new", label: "Add", area: "bookings" },
];
const SETUP: NavItem[] = [
  { href: "/admin/reports", label: "Reports", area: "reports" },
  { href: "/admin/resources", label: "Places and staff", area: "resources" },
  { href: "/admin/offerings", label: "Packages and services", area: "offerings" },
  { href: "/admin/hours", label: "Opening hours", area: "hours" },
  { href: "/admin/pricing", label: "Special rates", area: "pricing" },
  { href: "/admin/blocked", label: "Blocked dates", area: "blocked" },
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

  return (
    <div className="pb-24 lg:grid lg:min-h-dvh lg:grid-cols-[14rem_minmax(0,1fr)] lg:pb-0">
      <div className="border-line px-5 md:px-8 lg:border-r lg:px-4 lg:py-5">
        <div className="lg:sticky lg:top-5">
          <div className="flex min-h-16 items-center justify-between gap-4 lg:mb-5 lg:block">
            <Link href="/admin" className="flex min-w-0 items-center">
              <BusinessBrand
                mark={brandMark({
                  businessName: settings?.businessName ?? reservaConfig.brand.name,
                  logoUrl: settings?.logoUrl ?? null,
                  iconUrl: settings?.iconUrl ?? null,
                })}
              />
            </Link>
            <div className="shrink-0 text-right text-[0.9375rem] lg:mt-5 lg:text-left">
              <p>
                {session.name}, {session.role === "ADMIN" ? "owner" : "staff"}
              </p>
              <p className="flex justify-end gap-4 lg:justify-start">
                <Link href="/" className="flex min-h-10 items-center font-semibold text-brand-ink underline underline-offset-4">
                  View site
                </Link>
                <SignOutButton />
              </p>
            </div>
          </div>
          <AdminNav daily={visible(DAILY)} setup={visible(SETUP)} />
        </div>
      </div>
      <main id="main" className="mx-auto w-full max-w-6xl min-w-0 px-5 pt-4 md:px-8 lg:mx-0 lg:px-10 lg:pt-8 lg:pb-16">
        {children}
      </main>
      <BookingNotices since={new Date().toISOString()} />
    </div>
  );
}

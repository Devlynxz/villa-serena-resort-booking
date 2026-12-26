import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BusinessBrand } from "@/components/brand/business-brand";
import { PoweredByReserva } from "@/components/brand/reserva-logo";
import { Photo } from "@/components/ui";
import { brandMark } from "@/lib/brand-assets";
import { localMinuteOf } from "@/lib/dates";
import { greeting } from "@/lib/greeting";
import { isPhotoUrl } from "@/lib/photos";
import { safeAdminRedirect } from "@/lib/safe-redirect";
import { isDemo } from "@/server/demo";
import { demoGroups } from "@/server/demo-groups";
import { listPublicOfferings } from "@/server/data/public";
import { getSettingsOrNull } from "@/server/data/settings";
import { getStaffSession } from "@/server/session";
import { reservaConfig } from "@reserva/config";
import { DemoSignIn } from "./demo-sign-in";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeAdminRedirect((await searchParams).next);
  if (await getStaffSession()) redirect(next);
  const settings = await getSettingsOrNull();
  const name = settings?.businessName ?? reservaConfig.brand.name;
  const now = new Date();
  const tz = settings?.timezone ?? reservaConfig.defaults.timezone;
  const groups = settings ? await demoGroups(now, tz) : null;

  // The same photo as the front page's night stay: the place itself, after dark.
  const photo = settings ? ((await listPublicOfferings()).find((o) => o.endsNextDay && isPhotoUrl(o.photoUrl))?.photoUrl ?? settings.heroImageUrl) : null;

  return (
    <main id="main" className="grid min-h-dvh md:grid-cols-2">
      <div className="on-navy relative isolate flex flex-col justify-between gap-12 overflow-hidden bg-navy-2 px-5 py-8 text-white md:px-[clamp(1.5rem,6vw,5rem)] md:py-16">
        <Photo src={photo} alt="" priority className="absolute inset-0 -z-20" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(color-mix(in_oklab,var(--navy-2)_72%,transparent),color-mix(in_oklab,var(--navy-2)_45%,transparent)_40%,color-mix(in_oklab,var(--navy)_92%,transparent))]" />
        <Link href="/" className="self-start">
          <BusinessBrand mark={brandMark({ businessName: name, logoUrl: null, iconUrl: settings?.iconUrl ?? null })} />
        </Link>
        <div>
          <p className="text-[clamp(2.2rem,4vw,3.25rem)] leading-tight font-bold tracking-tight">{greeting(localMinuteOf(now, tz) / 60)}.</p>
          {groups && <p className="mt-3 text-lg">{describeGroups(groups)}</p>}
        </div>
      </div>
      <div className="flex flex-col justify-center px-5 py-10 md:px-[clamp(1.5rem,6vw,5rem)]">
        <div className="w-full max-w-[25rem] space-y-5">
          <div>
            <h1 className="text-[2rem]">Staff sign in</h1>
            <p className="mt-2 text-ink-muted">Guests don&apos;t need an account.</p>
          </div>
          {isDemo() && <DemoSignIn />}
          <SignInForm next={next} />
          {(settings?.showPoweredBy ?? true) && <PoweredByReserva onDark={false} />}
        </div>
      </div>
    </main>
  );
}

function describeGroups({ here, toArrive }: { here: number; toArrive: number }): string {
  const now = here === 0 ? "Nobody is here right now" : here === 1 ? "1 group is here" : `${here} groups are here`;
  if (toArrive === 0) return `${now}.`;
  return `${now}, and ${toArrive}${here ? " more" : ""} ${toArrive === 1 ? "arrives" : "arrive"} today.`;
}

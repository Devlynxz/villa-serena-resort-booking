import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BusinessBrand } from "@/components/brand/business-brand";
import { PoweredByReserva } from "@/components/brand/reserva-logo";
import { Clock } from "@/components/now";
import { brandMark } from "@/lib/brand-assets";
import { localMinuteOf } from "@/lib/dates";
import { formatClock } from "@/lib/display";
import { greeting, greetingColor, sceneColors } from "@/lib/resort-scene";
import { safeAdminRedirect } from "@/lib/safe-redirect";
import { isDemo } from "@/server/demo";
import { demoGroups } from "@/server/demo-groups";
import { getSettingsOrNull } from "@/server/data/settings";
import { getStaffSession } from "@/server/session";
import { reservaConfig } from "@reserva/config";
import { DemoSignIn } from "./demo-sign-in";
import { ResortScene } from "./resort-scene";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeAdminRedirect((await searchParams).next);
  if (await getStaffSession()) redirect(next);
  const settings = await getSettingsOrNull();
  const name = settings?.businessName ?? reservaConfig.brand.name;
  const mark = brandMark({ businessName: name, logoUrl: settings?.logoUrl ?? null, iconUrl: settings?.iconUrl ?? null });

  const now = new Date();
  const tz = settings?.timezone ?? reservaConfig.defaults.timezone;
  const hour = localMinuteOf(now, tz) / 60;
  const groups = settings ? await demoGroups(now, tz) : null;

  return (
    <main
      id="main"
      className="relative grid min-h-dvh grid-rows-[25rem_1fr] overflow-hidden md:grid-cols-[1fr_26rem] md:grid-rows-1 md:items-center md:gap-10 md:px-[5vw]"
      style={{ backgroundColor: sceneColors(hour).skyTop }}
    >
      <ResortScene hour={hour} className="absolute inset-x-0 top-0 h-[26rem] w-full md:h-full" />
      <div className="relative self-start px-5 py-6 md:px-0 md:py-14" style={{ color: greetingColor(hour) }}>
        <p className="font-heading text-[2.5rem] leading-tight md:text-6xl">{greeting(hour)}.</p>
        {/* Bold and large: the sky behind it passes through every mid-tone of the day. */}
        <p className="mt-2 max-w-sm text-xl leading-snug font-bold">
          It&apos;s <Clock timeZone={tz} locale={reservaConfig.locale} initial={formatClock(now, tz, reservaConfig.locale)} /> at {name}.
          {groups && ` ${describeGroups(groups)}`}
        </p>
      </div>
      <div className="relative space-y-5 rounded-t-2xl bg-surface px-5 pt-6 pb-10 md:rounded-2xl md:p-8">
        <BusinessBrand mark={mark} className="max-w-full" />
        <div>
          <h1 className="text-[1.75rem]">Staff sign in</h1>
          <p className="text-ink-muted">For staff and owners. Guests don&apos;t need an account.</p>
        </div>
        {isDemo() && <DemoSignIn />}
        <SignInForm next={next} />
        {(settings?.showPoweredBy ?? true) && <PoweredByReserva onDark={false} />}
      </div>
    </main>
  );
}

function describeGroups({ here, toArrive }: { here: number; toArrive: number }): string {
  const now = here === 0 ? "Nobody is here right now" : here === 1 ? "1 group is here" : `${here} groups are here`;
  if (toArrive === 0) return `${now}.`;
  return `${now}, and ${toArrive}${here ? " more" : ""} ${toArrive === 1 ? "arrives" : "arrive"} today.`;
}

import type { Metadata } from "next";
import { Photo } from "@/components/ui";
import { coverPhoto } from "@/lib/photos";
import { listPublicOfferings } from "@/server/data/public";
import { getSettings } from "@/server/data/settings";
import { LookupForm } from "./lookup-form";

export const metadata: Metadata = {
  title: "Find my booking",
  description: "Look up your booking with its code and the email you booked with.",
  robots: { index: false },
};

export default async function LookupPage() {
  const [settings, offerings] = await Promise.all([getSettings(), listPublicOfferings()]);
  const photo = coverPhoto(offerings.flatMap((o) => [...(o.photoUrl ? [o.photoUrl] : []), ...o.resources.flatMap((r) => r.photos)]));
  return (
    <main className="wrap grid gap-x-16 gap-y-10 pt-8 pb-16 md:grid-cols-[1fr_23rem] md:items-start md:pt-10">
      <div className="max-w-md">
        <h1>Find your booking</h1>
        <p className="mt-3 mb-7 text-ink-muted">Use the code from your booking page and the email you booked with.</p>
        <LookupForm />
        {settings.contactPhone && (
          <p className="mt-6">
            Lost your code? Call{" "}
            <a href={`tel:${settings.contactPhone.replace(/[^\d+]/g, "")}`} className="font-semibold whitespace-nowrap underline underline-offset-4">
              {settings.contactPhone}
            </a>{" "}
            with your name and date.
          </p>
        )}
      </div>
      {photo && <Photo src={photo} alt="" className="hidden h-[26rem] w-full rounded-lg md:block" />}
    </main>
  );
}

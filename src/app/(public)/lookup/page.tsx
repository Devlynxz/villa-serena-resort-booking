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
    <main className="mx-auto grid max-w-6xl gap-8 px-5 pt-8 md:grid-cols-[19rem_1fr] md:items-start md:gap-16 md:px-8 md:pt-12">
      {photo && <Photo src={photo} alt="" className="arch hidden w-full md:block" />}
      <div className="max-w-md">
        <h1 className="text-[2.125rem] md:text-5xl">Find my booking</h1>
        <p className="mt-2 mb-6 text-lg text-ink-muted">Use the code from your booking page and the email you booked with.</p>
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
    </main>
  );
}

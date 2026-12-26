import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DetailsForm } from "@/components/booking/details-form";
import { listPublicOfferings } from "@/server/data/public";
import { getSettings } from "@/server/data/settings";
import { type FlowParams, flowOfferings, flowSelection, flowSettings } from "../flow";

export const metadata: Metadata = { title: "Your details", robots: { index: false } };

/** Step two: who's coming. Needs a stay and a date from step one. */
export default async function DetailsPage({ searchParams }: { searchParams: Promise<FlowParams> }) {
  const [settings, rows, params] = await Promise.all([getSettings(), listPublicOfferings(), searchParams]);
  const offerings = flowOfferings(rows, settings);
  const flow = flowSettings(settings);
  const selection = flowSelection(offerings, params, flow.today);
  const offering = offerings.find((o) => o.slug === selection.offering);
  if (!offering || !selection.date || (offering.mode === "SLOT" && !selection.time)) redirect("/book");
  return <DetailsForm offering={offering} selection={selection} settings={flow} />;
}

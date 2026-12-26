import type { Metadata } from "next";
import { Planner } from "@/components/booking/planner";
import { listPublicOfferings } from "@/server/data/public";
import { getSettings } from "@/server/data/settings";
import { type FlowParams, flowOfferings, flowSelection, flowSettings } from "./flow";

export const metadata: Metadata = {
  title: "Book",
  description: "See open dates and prices, then book and pay your deposit online.",
};

export default async function BookPage({ searchParams }: { searchParams: Promise<FlowParams> }) {
  const [settings, rows, params] = await Promise.all([getSettings(), listPublicOfferings(), searchParams]);
  const offerings = flowOfferings(rows, settings);
  const flow = flowSettings(settings);
  return (
    <main className="wrap pt-8 pb-16 md:pt-10">
      <h1 className="mb-6">{offerings.length > 0 ? "See open dates and prices" : "Book your visit"}</h1>
      {offerings.length > 0 ? (
        <Planner offerings={offerings} settings={flow} initial={flowSelection(offerings, params, flow.today)} syncUrl />
      ) : (
        <p className="text-ink-muted">Nothing is open for booking right now. Please contact us directly.</p>
      )}
    </main>
  );
}

/** What a demo visitor should know at this step. Callers render it only on demo sites. */
export function DemoNote({ children }: { children: React.ReactNode }) {
  return <p className="rounded-control bg-sun-soft px-4 py-3">{children}</p>;
}

/** Beside every button that leads to a payment page. */
export const DEMO_PAYMENT_NOTE = "This is a demo, so the payment is only a test and no real money moves. Don't enter your own card, GCash or Maya details.";

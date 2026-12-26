// Shown while the booking page loads stays and settings.
export default function BookLoading() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-6 md:px-8 md:pt-10 lg:grid lg:grid-cols-[1fr_21rem] lg:gap-16" aria-busy="true" aria-live="polite">
      <p className="sr-only">Loading what you can book…</p>
      <div aria-hidden="true">
        <div className="h-11 w-64 animate-pulse rounded bg-surface-muted" />
        <div className="mt-10 space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-card bg-surface-muted" />
          ))}
        </div>
      </div>
      <div className="hidden h-96 animate-pulse rounded-card bg-surface-muted lg:block" aria-hidden="true" />
    </div>
  );
}

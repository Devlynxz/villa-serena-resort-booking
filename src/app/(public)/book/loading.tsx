// Shown while the booking pages load stays and settings.
export default function BookLoading() {
  return (
    <div className="wrap pt-8 pb-16 md:pt-10" aria-busy="true" aria-live="polite">
      <p className="sr-only">Loading what you can book…</p>
      <div aria-hidden="true">
        <div className="mb-6 h-11 w-72 max-w-full animate-pulse rounded bg-surface-muted" />
        <div className="h-[34rem] animate-pulse rounded-xl bg-shallow" />
      </div>
    </div>
  );
}

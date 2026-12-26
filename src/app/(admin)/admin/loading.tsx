// Admin pages query the database on every visit; show the shape while they load.
export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <p className="sr-only">Loading…</p>
      <div className="animate-pulse" aria-hidden="true">
        <div className="h-11 w-64 max-w-full rounded-control bg-surface-muted" />
        <div className="mt-3 mb-8 h-5 w-80 max-w-full rounded bg-surface-muted" />
        <div className="h-52 rounded-card bg-surface-muted" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="mt-6 h-10 border-b border-line" />
        ))}
      </div>
    </div>
  );
}

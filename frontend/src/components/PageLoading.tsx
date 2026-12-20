// Loading placeholder for the logged-in areas (dashboard, admin, account, shortlist), whose pages
// wait for the backend. Not used on public pages: a loading boundary streams the response, which
// would turn their 404s (unpublished or missing releases) into soft 404s with status 200.
export function PageLoading() {
  return (
    <div className="page-container py-10 sm:py-14" role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true" className="space-y-6 motion-safe:animate-pulse">
        <span className="block h-1 w-16 bg-brand" />
        <div className="h-9 w-3/4 max-w-xl rounded-card bg-surface" />
        <div className="h-5 w-full max-w-2xl rounded-card bg-surface" />
        <div className="h-5 w-2/3 max-w-xl rounded-card bg-surface" />
        <div className="grid gap-5 pt-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-48 rounded-card border border-line bg-surface" />
          <div className="h-48 rounded-card border border-line bg-surface" />
          <div className="hidden h-48 rounded-card border border-line bg-surface lg:block" />
        </div>
      </div>
    </div>
  );
}

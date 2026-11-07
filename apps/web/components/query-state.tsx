import { Alert, Button, Skeleton } from '@edupilot/ui';
export function LoadingState() {
  return (
    <div role="status" aria-label="Loading content">
      <Skeleton className="skeleton-heading" />
      <div className="stats-grid">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="skeleton-card" />
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
export function ErrorState({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Alert variant="error">
      <p>{error instanceof Error ? error.message : 'Unable to load this page.'}</p>
      <Button variant="secondary" size="small" onClick={retry}>
        Try again
      </Button>
    </Alert>
  );
}

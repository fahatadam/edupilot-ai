export function WorkspaceSkeleton() {
  return (
    <div className="d-workspace-skeleton" role="status">
      <span className="sr-only">Loading your workspace…</span>
      <div className="d-skeleton d-skeleton-title" />
      <div className="d-skeleton d-skeleton-description" />
      <div className="d-skeleton d-skeleton-banner" />
      <div className="d-skeleton-cards">
        {[1, 2, 3].map((item) => (
          <div key={item} className="d-skeleton" />
        ))}
      </div>
    </div>
  );
}

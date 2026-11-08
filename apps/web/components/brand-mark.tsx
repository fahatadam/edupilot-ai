/** Shared geometric EduPilot identity; presentation belongs to the calling component. */
export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M6 28 17 7h6l11 21-14 7L6 28Z" fill="currentColor" opacity=".12" />
      <path
        d="m9 27 11-20 11 20-11 7-11-7Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M20 7v27M9 27l11-7 11 7M15 17h10"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="m20 20-5-3 5-10 5 10-5 3Z" fill="currentColor" />
    </svg>
  );
}

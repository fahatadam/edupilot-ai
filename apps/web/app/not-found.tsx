import Link from 'next/link';
import { EmptyState, Button } from '@edupilot/ui';
export default function Page() {
  return (
    <main id="main" className="container section">
      <EmptyState
        title="This page isn’t here."
        description="Head back to EduPilot and continue your journey."
      >
        <Button asChild>
          <Link href="/">Go home</Link>
        </Button>
      </EmptyState>
    </main>
  );
}

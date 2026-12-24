import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { modules } from '@edupilot/constants';
import { EmptyState, Button, Badge } from '@edupilot/ui';
import { PageHeading } from '@/components/page-heading';
import { frontendPreview } from '@/lib/app-mode';
import { legacyFutureModules } from '@/data/dashboardNavigation';
import { ComingSoon } from '@/features/support/components/coming-soon';
export default async function Page({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  if (module === 'researchmate') redirect('/dashboard/researchmate');
  if (module === 'datalab') redirect('/dashboard/datalab');
  if (module === 'eduworkspace' || module === 'workspace') redirect('/dashboard/workspace');
  if (frontendPreview() && legacyFutureModules[module])
    return <ComingSoon moduleId={legacyFutureModules[module]} />;
  const item = modules.find((m) => m.id === module && m.phase === 3);
  if (!item) notFound();
  return (
    <>
      <PageHeading
        eyebrow="THE EDUPILOT ECOSYSTEM"
        title={item.name}
        description={item.description}
      >
        <Badge>Coming soon</Badge>
      </PageHeading>
      <EmptyState
        title="A new chapter is coming."
        description="This module is planned for ecosystem expansion after student MVP testing."
      >
        <Button asChild variant="secondary">
          <Link href="/dashboard">Back to your workspace</Link>
        </Button>
      </EmptyState>
      <div className="tool-grid">
        {modules
          .filter((m) => m.phase === 3)
          .map((m) => (
            <Link className="card" key={m.id} href={'/modules/' + m.id}>
              <h3>{m.name}</h3>
              <p>{m.description}</p>
              <Badge>Coming soon</Badge>
            </Link>
          ))}
      </div>
    </>
  );
}

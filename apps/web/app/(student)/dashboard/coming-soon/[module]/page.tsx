import { notFound, redirect } from 'next/navigation';
import { futureModules } from '@/data/dashboardNavigation';
import { ComingSoon } from '@/features/support/components/coming-soon';
export function generateStaticParams() {
  return futureModules.map((module) => ({ module: module.id }));
}
export async function generateMetadata({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  return {
    title: `${futureModules.find((item) => item.id === module)?.title ?? 'Module'} â€” Coming Soon`,
  };
}
export default async function Page({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  if (module === 'researchmate') redirect('/dashboard/researchmate');
  if (module === 'datalab') redirect('/dashboard/datalab');
  if (module === 'eduworkspace') redirect('/dashboard/workspace');
  if (!futureModules.some((item) => item.id === module)) notFound();
  return <ComingSoon moduleId={module} />;
}

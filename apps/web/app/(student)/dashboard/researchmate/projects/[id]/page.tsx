import { ResearchMateWorkspace } from '@/features/researchmate/components/researchmate-workspace';

export const metadata = { title: 'Research Project — ResearchMate' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ResearchMateWorkspace projectId={id} />;
}

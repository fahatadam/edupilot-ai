import { MentorWorkspace } from '@/features/ai/components/mentor-workspace';
export const metadata = { title: 'EduPilot Mentor' };
export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  const initialTab = view === 'careers' ? 'careers' : 'overview';
  return <MentorWorkspace key={initialTab} initialTab={initialTab} />;
}

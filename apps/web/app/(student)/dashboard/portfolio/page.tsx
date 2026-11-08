import { PortfolioWorkspace } from '@/features/portfolio/components/portfolio-workspace';
export const metadata = { title: 'My Portfolio' };
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const initialTab = [
    'projects',
    'skills',
    'education',
    'certificates',
    'experience',
    'links',
  ].includes(tab ?? '')
    ? tab!
    : 'overview';
  return <PortfolioWorkspace key={initialTab} initialTab={initialTab} />;
}

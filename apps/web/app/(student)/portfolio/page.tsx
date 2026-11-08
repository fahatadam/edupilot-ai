import { Portfolio } from '@/features/portfolio/components/portfolio';
import { PortfolioWorkspace } from '@/features/portfolio/components/portfolio-workspace';
import { frontendPreview } from '@/lib/app-mode';
export default function Page() {
  return frontendPreview() ? <PortfolioWorkspace /> : <Portfolio />;
}

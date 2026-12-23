import type { ReactNode } from 'react';
import { ResearchMateProvider } from '@/features/researchmate/researchmate-context';

export default function ResearchMateLayout({ children }: { children: ReactNode }) {
  return <ResearchMateProvider>{children}</ResearchMateProvider>;
}

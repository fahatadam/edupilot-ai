import type { ReactNode } from 'react';
import { DataLabProvider } from '@/features/datalab/datalab-context';

export default function DataLabLayout({ children }: { children: ReactNode }) {
  return <DataLabProvider>{children}</DataLabProvider>;
}

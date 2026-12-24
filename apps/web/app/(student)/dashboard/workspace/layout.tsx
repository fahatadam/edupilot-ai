import type { ReactNode } from 'react';
import { EduWorkspaceProvider } from '@/features/eduworkspace/eduworkspace-context';

export default function EduWorkspaceLayout({ children }: { children: ReactNode }) {
  return <EduWorkspaceProvider>{children}</EduWorkspaceProvider>;
}

'use client';
import { createContext, useContext } from 'react';
import type { StudentApi } from '@/lib/student-api';
import type { PreviewApi } from '@/lib/preview/student-api';

export const WorkspaceContext = createContext<{
  api: StudentApi;
  previewApi: PreviewApi | null;
  resetPreview: () => void;
} | null>(null);

export function useWorkspace() {
  const workspace = useContext(WorkspaceContext);
  if (!workspace) throw new Error('Student features must be rendered inside Providers.');
  return workspace;
}
export function useApi() {
  return useWorkspace().api;
}

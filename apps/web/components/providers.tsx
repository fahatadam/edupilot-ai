'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiClient } from '@edupilot/api-client';
import { WorkspaceContext } from '@/hooks/use-api';
import { frontendPreview } from '@/lib/app-mode';
import { createPreviewApi } from '@/lib/preview/student-api';

export function Providers({ children }: { children: React.ReactNode }) {
  const [revision, setRevision] = useState(0);
  return (
    <Workspace key={revision} onReset={() => setRevision((value) => value + 1)}>
      {children}
    </Workspace>
  );
}

function Workspace({ children, onReset }: { children: React.ReactNode; onReset: () => void }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, staleTime: 30000, refetchOnWindowFocus: false } },
      }),
  );
  const [services] = useState(() => {
    const previewApi = frontendPreview() ? createPreviewApi() : null;
    return {
      api:
        previewApi ??
        new ApiClient(process.env.NEXT_PUBLIC_API_URL ?? '/api/backend', async () => null),
      previewApi,
    };
  });
  return (
    <WorkspaceContext.Provider
      value={{
        ...services,
        resetPreview: () => {
          if (!services.previewApi) return;
          client.clear();
          onReset();
        },
      }}
    >
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </WorkspaceContext.Provider>
  );
}

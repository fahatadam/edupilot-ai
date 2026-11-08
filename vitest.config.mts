import { defineConfig } from 'vitest/config';
import path from 'node:path';
export default defineConfig({
  test: {
    maxWorkers: 2,
    projects: [
      {
        test: {
          name: 'core',
          environment: 'node',
          include: [
            'apps/backend/tests/**/*.test.ts',
            'packages/*/tests/**/*.test.ts',
            'tests/integration/**/*.test.ts',
          ],
        },
      },
      {
        resolve: { alias: { '@': path.resolve('apps/web') } },
        test: {
          name: 'gateway',
          env: { NEXT_PUBLIC_APP_MODE: 'connected' },
          environment: 'node',
          include: ['apps/web/tests/**/*.test.ts'],
        },
      },
      {
        resolve: { alias: { '@': path.resolve('apps/web') } },
        test: {
          name: 'web',
          env: { NEXT_PUBLIC_APP_MODE: 'connected' },
          environment: 'jsdom',
          include: ['apps/web/tests/**/*.test.tsx'],
          setupFiles: ['apps/web/tests/setup.ts'],
        },
      },
    ],
  },
});

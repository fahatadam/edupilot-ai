'use client';
import { ApiClient } from '@edupilot/api-client';
const client = new ApiClient(process.env.NEXT_PUBLIC_API_URL ?? '/api/backend', async () => null);
export function useApi() {
  return client;
}

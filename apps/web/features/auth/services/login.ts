import { authResponseSchema, loginRequestSchema } from '@edupilot/validators';
import type { z } from 'zod';
import { frontendPreview } from '@/lib/app-mode';

export type LoginInput = z.infer<typeof loginRequestSchema>;

/** Same-origin session gateway only: no provider client or tokens enter browser state. */
export async function signIn(input: LoginInput) {
  if (frontendPreview()) throw new Error('Authentication is disconnected in the frontend preview.');
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(loginRequestSchema.parse(input)),
    signal: AbortSignal.timeout(20000),
    cache: 'no-store',
    credentials: 'same-origin',
  });
  const body = authResponseSchema.parse(await response.json());
  if (!response.ok && !('error' in body)) throw new Error('Invalid authentication response.');
  return body;
}

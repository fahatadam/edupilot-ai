import {
  authResponseSchema,
  emailSchema,
  registerSchema,
  resetPasswordSchema,
  type RegistrationInput,
} from '@edupilot/validators';
import { z } from 'zod';
import { frontendPreview } from '@/lib/app-mode';

type AuthRequests = {
  register: RegistrationInput;
  'forgot-password': { email: string };
  'resend-verification': { email: string };
  'reset-password': z.infer<typeof resetPasswordSchema>;
  'clear-verification': Record<string, never>;
  'clear-recovery': Record<string, never>;
};
const schemas = {
  register: registerSchema,
  'forgot-password': emailSchema,
  'resend-verification': emailSchema,
  'reset-password': resetPasswordSchema,
  'clear-verification': z.object({}).strict(),
  'clear-recovery': z.object({}).strict(),
};
export class AccountRequestError extends Error {
  constructor(
    message: string,
    public status = 0,
    public retryAfterSeconds = 0,
  ) {
    super(message);
  }
}
export async function accountRequest<Action extends keyof AuthRequests>(
  action: Action,
  input: AuthRequests[Action],
) {
  if (frontendPreview())
    throw new AccountRequestError('Account services are disconnected in the frontend preview.');
  const payload = schemas[action].parse(input);
  let response: Response;
  try {
    response = await fetch('/api/auth/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new AccountRequestError(
      action === 'register'
        ? 'We couldn’t confirm this request. Check your inbox before trying again.'
        : 'Unable to connect. Please try again.',
    );
  }
  const parsed = authResponseSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success)
    throw new AccountRequestError(
      'We couldn’t confirm the response. Please try again.',
      response.status,
    );
  if ('error' in parsed.data) {
    const seconds = Number(response.headers.get('Retry-After') ?? 0);
    throw new AccountRequestError(
      parsed.data.error.message,
      response.status,
      Number.isInteger(seconds) && seconds > 0 && seconds <= 3600 ? seconds : 0,
    );
  }
  if (!response.ok)
    throw new AccountRequestError(
      'The request could not be completed. Please try again.',
      response.status,
    );
  if (action === 'register' && parsed.data.redirect !== '/verify-email')
    throw new AccountRequestError(
      'We couldn’t confirm registration. Check your inbox before trying again.',
    );
  return parsed.data;
}

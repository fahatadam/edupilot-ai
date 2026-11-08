import { afterEach, describe, expect, it, vi } from 'vitest';
import { accountRequest } from '../features/auth/services/account';
afterEach(() => vi.unstubAllGlobals());
describe('Validated browser account transport', () => {
  it('rejects invalid requests without making a network request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(accountRequest('forgot-password', { email: 'invalid' })).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('rejects a successful-looking body returned with a failure HTTP status', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ message: 'Request accepted.' }, { status: 503 })),
    );
    await expect(
      accountRequest('forgot-password', { email: 'student@example.test' }),
    ).rejects.toThrow('could not be completed');
  });
  it('rejects malformed provider responses and accepts bounded server resend cooldowns', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ success: true }))
        .mockResolvedValueOnce(
          Response.json(
            {
              error: {
                code: 'RATE_LIMITED',
                message: 'Please wait.',
                requestId: '20000000-0000-4000-8000-000000000001',
              },
            },
            { status: 429, headers: { 'Retry-After': '60' } },
          ),
        ),
    );
    await expect(
      accountRequest('resend-verification', { email: 'student@example.test' }),
    ).rejects.toThrow('confirm the response');
    await expect(
      accountRequest('resend-verification', { email: 'student@example.test' }),
    ).rejects.toMatchObject({ status: 429, retryAfterSeconds: 60 });
  });
});

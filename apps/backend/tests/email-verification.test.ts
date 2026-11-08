import { afterEach, describe, expect, it, vi } from 'vitest';
import { ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { verifyConfirmedEmail } from '../dist/modules/auth/token-verifier.service.js';
const id = '20000000-0000-4000-8000-000000000001';
afterEach(() => vi.unstubAllGlobals());
describe('Independent email verification in NestJS', () => {
  it('requires matching provider-confirmed identity and forwards only server credentials', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json({ id, email_confirmed_at: '2026-11-08T12:00:00Z' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(
      verifyConfirmedEmail(
        'fixture-access-token',
        id,
        'https://auth.example.test',
        'fixture-anon-key',
      ),
    ).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(
      'https://auth.example.test/auth/v1/user',
      expect.objectContaining({
        headers: { Authorization: 'Bearer fixture-access-token', apikey: 'fixture-anon-key' },
      }),
    );
  });
  it.each([null, undefined, 'invalid-date'])(
    'rejects unconfirmed or malformed provider state (%s)',
    async (email_confirmed_at) => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ id, email_confirmed_at })));
      await expect(
        verifyConfirmedEmail('fixture', id, 'https://auth.example.test', 'fixture'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    },
  );
  it('rejects mismatched identities even when both emails are confirmed', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({
          id: '20000000-0000-4000-8000-000000000002',
          email_confirmed_at: '2026-11-08T12:00:00Z',
        }),
      ),
    );
    await expect(
      verifyConfirmedEmail('fixture', id, 'https://auth.example.test', 'fixture'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it('fails closed and sanitizes transport errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sensitive-provider-detail')));
    await expect(
      verifyConfirmedEmail('fixture', id, 'https://auth.example.test', 'fixture'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(
      verifyConfirmedEmail('fixture', id, 'https://auth.example.test', 'fixture'),
    ).rejects.not.toThrow('sensitive-provider-detail');
  });
});

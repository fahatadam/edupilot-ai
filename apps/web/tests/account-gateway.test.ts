import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../app/api/auth/[action]/route';
import { authRateLimiter } from '../features/auth/server/auth-rate-limit';
import { writeAuthFlow, readAuthFlow, tokenFingerprint } from '../lib/auth-flow';
import { registrationFixture } from './fixtures/registration';
const state = vi.hoisted(() => ({
  authConfigured: vi.fn(),
  serverAuth: vi.fn(),
  cookies: new Map<string, string>(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => state);
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      state.cookies.has(name) ? { value: state.cookies.get(name) } : undefined,
    set: (name: string, value: string) => state.cookies.set(name, value),
  }),
}));
const origin = 'http://localhost:3000';
const userId = '20000000-0000-4000-8000-000000000001';
const user = { id: userId, email_confirmed_at: '2026-11-08T12:00:00Z' };
const token = 'fixture-access-token';
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('SITE_URL', origin);
  vi.stubEnv('AUTH_FLOW_SECRET', 'fixture-only-secret-with-at-least-32-characters');
  state.authConfigured.mockReturnValue(true);
  state.cookies.clear();
  authRateLimiter.clear();
});
afterEach(() => vi.unstubAllEnvs());
async function request(action: string, input: unknown) {
  return POST(
    new Request(origin + '/api/auth/' + action, {
      method: 'POST',
      headers: { Origin: origin },
      body: JSON.stringify(input),
    }),
    { params: Promise.resolve({ action }) },
  );
}
function resetAuth(updateUser = vi.fn().mockResolvedValue({ data: { user }, error: null })) {
  return {
    getUser: vi.fn().mockResolvedValue({ data: { user }, error: null }),
    getSession: vi
      .fn()
      .mockResolvedValue({ data: { session: { access_token: token } }, error: null }),
    updateUser,
    signOut: vi.fn().mockResolvedValue({ error: null }),
  };
}
async function resetGrant(expiresAt = Date.now() + 1200000, accessToken = token) {
  await writeAuthFlow({
    kind: 'password-reset',
    userId,
    tokenHash: tokenFingerprint(accessToken),
    expiresAt,
  });
}
describe('Account creation and recovery session gateway', () => {
  it('rejects incomplete registration and unconfigured flow protection before contacting Supabase', async () => {
    expect(
      (await request('register', { email: 'student@example.test', password: 'Strong1!' })).status,
    ).toBe(400);
    vi.stubEnv('AUTH_FLOW_SECRET', '');
    expect((await request('register', registrationFixture)).status).toBe(503);
    expect(state.serverAuth).not.toHaveBeenCalled();
  });
  it('does not initiate email requests without a configured production callback origin', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SITE_URL', '');
    expect((await request('register', registrationFixture)).status).toBe(503);
    expect((await request('forgot-password', { email: registrationFixture.email })).status).toBe(
      503,
    );
    expect(state.serverAuth).not.toHaveBeenCalled();
  });
  it('sends credentials only to Auth, records encrypted pending state, and never assumes verification', async () => {
    const signUp = vi
      .fn()
      .mockResolvedValue({ data: { user: { id: userId }, session: null }, error: null });
    state.serverAuth.mockResolvedValue({ auth: { signUp } });
    const response = await request('register', registrationFixture);
    expect(response.status).toBe(200);
    expect((await response.json()).redirect).toBe('/verify-email');
    const payload = signUp.mock.calls[0]![0];
    expect(payload.options.emailRedirectTo).toBe(origin + '/auth/callback?type=signup');
    expect(payload.options.data.registration).not.toHaveProperty('password');
    expect(payload.options.data.registration).not.toHaveProperty('confirmPassword');
    expect(state.cookies.get('edupilot-verification')).not.toContain(registrationFixture.email);
    expect(await readAuthFlow('verification')).toEqual(
      expect.objectContaining({ email: registrationFixture.email, kind: 'verification' }),
    );
  });
  it('treats repeated pending submissions idempotently without creating another account', async () => {
    const signUp = vi
      .fn()
      .mockResolvedValue({ data: { user: { id: userId }, session: null }, error: null });
    state.serverAuth.mockResolvedValue({ auth: { signUp } });
    expect((await request('register', registrationFixture)).status).toBe(200);
    expect((await request('register', registrationFixture)).status).toBe(200);
    expect(signUp).toHaveBeenCalledTimes(1);
  });
  it('refuses signup projects with email confirmation disabled', async () => {
    const signOut = vi.fn().mockResolvedValue({ error: null });
    state.serverAuth.mockResolvedValue({
      auth: {
        signUp: vi
          .fn()
          .mockResolvedValue({ data: { user, session: { access_token: token } }, error: null }),
        signOut,
      },
    });
    const response = await request('register', registrationFixture);
    expect(response.status).toBe(503);
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(await readAuthFlow('verification')).toBeNull();
  });
  it('rejects unverified successful login sessions', async () => {
    const signOut = vi.fn().mockResolvedValue({ error: null });
    state.serverAuth.mockResolvedValue({
      auth: {
        signInWithPassword: vi.fn().mockResolvedValue({
          data: { user: { id: userId, email_confirmed_at: null }, session: {} },
          error: null,
        }),
        signOut,
      },
    });
    expect(
      (
        await request('login', {
          email: registrationFixture.email,
          password: registrationFixture.password,
        })
      ).status,
    ).toBe(401);
    expect(signOut).toHaveBeenCalled();
  });
  it('keeps unknown and existing recovery emails indistinguishable and preserves cooldowns across cookie clearing', async () => {
    const resetPasswordForEmail = vi.fn().mockResolvedValue({ error: { code: 'user_not_found' } });
    state.serverAuth.mockResolvedValue({ auth: { resetPasswordForEmail } });
    const first = await request('forgot-password', { email: 'unknown@example.test' });
    expect(first.status).toBe(200);
    expect((await first.json()).message).toContain('If an account exists');
    state.cookies.clear();
    const second = await request('forgot-password', { email: 'UNKNOWN@EXAMPLE.TEST' });
    expect(second.status).toBe(429);
    expect(Number(second.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(resetPasswordForEmail).toHaveBeenCalledTimes(1);
    expect(resetPasswordForEmail).toHaveBeenCalledWith('unknown@example.test', {
      redirectTo: origin + '/auth/callback?type=recovery&next=/reset-password',
    });
  });
  it('sanitizes email service failures and does not create successful pending state', async () => {
    state.serverAuth.mockResolvedValue({
      auth: {
        resend: vi.fn().mockResolvedValue({
          error: { code: 'request_timeout', message: 'private-provider-detail' },
        }),
      },
    });
    const response = await request('resend-verification', { email: 'student@example.test' });
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('private-provider-detail');
    expect(await readAuthFlow('verification')).toBeNull();
  });
  it('does not allow ordinary sessions, expired grants or mismatched tokens to update a password', async () => {
    const auth = resetAuth();
    state.serverAuth.mockResolvedValue({ auth });
    const input = { password: 'FixtureStrong1!', confirmPassword: 'FixtureStrong1!' };
    expect((await request('reset-password', input)).status).toBe(401);
    await resetGrant(Date.now() - 1000);
    expect((await request('reset-password', input)).status).toBe(401);
    await resetGrant(Date.now() + 1200000, 'different-token');
    expect((await request('reset-password', input)).status).toBe(401);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it('checks confirmation server-side and clears reset permission after a verified password update', async () => {
    const auth = resetAuth();
    state.serverAuth.mockResolvedValue({ auth });
    await resetGrant();
    expect(
      (
        await request('reset-password', {
          password: 'FixtureStrong1!',
          confirmPassword: 'Different1!',
        })
      ).status,
    ).toBe(400);
    expect(auth.updateUser).not.toHaveBeenCalled();
    const response = await request('reset-password', {
      password: 'FixtureStrong1!',
      confirmPassword: 'FixtureStrong1!',
    });
    expect(response.status).toBe(200);
    expect(auth.updateUser).toHaveBeenCalledWith({ password: 'FixtureStrong1!' });
    expect(auth.signOut).toHaveBeenCalled();
    expect(await readAuthFlow('password-reset')).toBeNull();
  });
  it('prevents concurrent password updates and rejects replay of a consumed reset grant', async () => {
    let finish!: (value: unknown) => void;
    const updateUser = vi.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const auth = resetAuth(updateUser);
    state.serverAuth.mockResolvedValue({ auth });
    await resetGrant();
    const saved = state.cookies.get('edupilot-password-reset')!;
    const input = { password: 'FixtureStrong1!', confirmPassword: 'FixtureStrong1!' };
    const first = request('reset-password', input);
    await vi.waitFor(() => expect(updateUser).toHaveBeenCalledTimes(1));
    expect((await request('reset-password', input)).status).toBe(401);
    finish({ data: { user }, error: null });
    expect((await first).status).toBe(200);
    state.cookies.set('edupilot-password-reset', saved);
    expect((await request('reset-password', input)).status).toBe(401);
    expect(updateUser).toHaveBeenCalledTimes(1);
  });
});

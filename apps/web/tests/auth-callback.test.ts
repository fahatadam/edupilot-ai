import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthChangeEvent } from '@supabase/supabase-js';
import { GET } from '../app/auth/callback/route';
import { openAuthFlow, tokenFingerprint } from '../lib/auth-flow';
const state = vi.hoisted(() => ({
  authConfigured: vi.fn(),
  serverAuth: vi.fn(),
  cookies: new Map<string, string>(),
  listener: undefined as ((event: AuthChangeEvent) => void) | undefined,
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
const user = {
  id: '20000000-0000-4000-8000-000000000001',
  email: 'student@example.test',
  email_confirmed_at: '2026-11-08T12:00:00Z',
};
const session = {
  access_token: 'fixture-recovery-token',
  user,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
};
function provider(recovery = false) {
  const unsubscribe = vi.fn();
  return {
    unsubscribe,
    auth: {
      onAuthStateChange: vi.fn((listener: (event: AuthChangeEvent) => void) => {
        state.listener = listener;
        return { data: { subscription: { unsubscribe } } };
      }),
      exchangeCodeForSession: vi.fn(async () => {
        state.listener?.(recovery ? 'PASSWORD_RECOVERY' : 'SIGNED_IN');
        return { data: { session, user }, error: null };
      }),
      verifyOtp: vi.fn().mockResolvedValue({ data: { session, user }, error: null }),
      getUser: vi.fn().mockResolvedValue({ data: { user }, error: null }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('AUTH_FLOW_SECRET', 'fixture-only-secret-with-at-least-32-characters');
  state.authConfigured.mockReturnValue(true);
  state.cookies.clear();
  state.listener = undefined;
});
afterEach(() => vi.unstubAllEnvs());
const callback = (query: string) =>
  GET(new Request('http://localhost:3000/auth/callback?' + query));
describe('Provider-confirmed callback purpose', () => {
  it('creates a short-lived reset grant only after a successful recovery OTP', async () => {
    const auth = provider();
    state.serverAuth.mockResolvedValue(auth);
    const response = await callback('token_hash=fixture-hash&type=recovery&next=/reset-password');
    expect(response.headers.get('location')).toBe('http://localhost:3000/reset-password');
    const grant = openAuthFlow(state.cookies.get('edupilot-password-reset'), 'password-reset');
    expect(grant).toEqual(
      expect.objectContaining({
        userId: user.id,
        tokenHash: tokenFingerprint(session.access_token),
      }),
    );
    expect(grant!.expiresAt).toBeLessThanOrEqual(Date.now() + 1200000);
    expect(auth.unsubscribe).toHaveBeenCalled();
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
  it('accepts PKCE recovery only when Supabase emits PASSWORD_RECOVERY', async () => {
    state.serverAuth.mockResolvedValue(provider(true));
    const response = await callback('code=fixture-code&type=recovery&next=/reset-password');
    expect(response.headers.get('location')).toContain('/reset-password');
    expect(
      openAuthFlow(state.cookies.get('edupilot-password-reset'), 'password-reset'),
    ).not.toBeNull();
  });
  it('does not turn ordinary sign-in or signup into recovery by changing query parameters', async () => {
    state.serverAuth.mockResolvedValue(provider(false));
    const response = await callback('code=fixture-code&type=recovery&next=/reset-password');
    expect(response.headers.get('location')).toBe('http://localhost:3000/verify-email');
    expect(openAuthFlow(state.cookies.get('edupilot-password-reset'), 'password-reset')).toBeNull();
  });
  it.each(['otp_expired', 'otp_disabled', 'invalid_token'])(
    'rejects expired, used or invalid links (%s)',
    async (code) => {
      const auth = provider();
      auth.auth.verifyOtp.mockResolvedValue({
        data: { session: null, user: null },
        error: { code },
      });
      state.serverAuth.mockResolvedValue(auth);
      const response = await callback('token_hash=fixture-hash&type=recovery');
      expect(response.headers.get('location')).toContain('/reset-password?notice=invalid-link');
      expect(
        openAuthFlow(state.cookies.get('edupilot-password-reset'), 'password-reset'),
      ).toBeNull();
    },
  );
  it('checks confirmed provider identity before allowing account access', async () => {
    const auth = provider();
    auth.auth.getUser.mockResolvedValue({
      data: { user: { ...user, email_confirmed_at: null } },
      error: null,
    });
    state.serverAuth.mockResolvedValue(auth);
    const response = await callback('token_hash=fixture-hash&type=signup');
    expect(response.headers.get('location')).toContain('/verify-email?notice=invalid-link');
    expect(auth.auth.signOut).toHaveBeenCalled();
  });
  it('does not consume a recovery link when secure flow configuration is missing', async () => {
    vi.stubEnv('AUTH_FLOW_SECRET', '');
    const response = await callback('token_hash=fixture-hash&type=recovery');
    expect(response.headers.get('location')).toContain('/reset-password?notice=setup');
    expect(state.serverAuth).not.toHaveBeenCalled();
  });
  it('rejects oversized and ambiguous callback inputs before creating a provider client', async () => {
    await callback('code=' + 'x'.repeat(2049));
    await callback('code=fixture&token_hash=fixture&type=signup');
    expect(state.serverAuth).not.toHaveBeenCalled();
  });
  it('keeps verified callback redirects on the application origin', async () => {
    state.serverAuth.mockResolvedValue(provider());
    const response = await callback('token_hash=fixture-hash&type=signup&next=//external.example');
    expect(response.headers.get('location')).toBe('http://localhost:3000/verify-email');
  });
});

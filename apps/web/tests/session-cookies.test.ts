import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import type { CookieOptions } from '@supabase/ssr';
import { NextRequest } from 'next/server';
import { serverAuth } from '../lib/supabase/server';
import { proxy } from '../proxy';
import { POST } from '../app/api/auth/[action]/route';
import { SESSION_PREFERENCE_COOKIE, REMEMBER_SECONDS } from '../lib/supabase/session-cookies';

type Adapter = {
  getAll: () => { name: string; value: string }[];
  setAll: (cookies: { name: string; value: string; options: CookieOptions }[]) => void;
};
const fixture = vi.hoisted(() => ({
  adapters: [] as Adapter[],
  cookies: new Map<string, string>(),
  set: vi.fn(),
  getUser: vi.fn(),
  signIn: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      fixture.cookies.has(name) ? { name, value: fixture.cookies.get(name) } : undefined,
    getAll: () => Array.from(fixture.cookies, ([name, value]) => ({ name, value })),
    set: fixture.set,
  }),
}));
vi.mock('@supabase/ssr', () => ({
  createServerClient: (_url: string, _key: string, options: { cookies: Adapter }) => {
    fixture.adapters.push(options.cookies);
    return { auth: { getUser: fixture.getUser, signInWithPassword: fixture.signIn } };
  },
}));

const tokenCookie = {
  name: 'sb-project-auth-token',
  value: 'fixture-session',
  options: { maxAge: 400 * 86400, expires: new Date('2030-01-01') },
};
beforeEach(() => {
  vi.clearAllMocks();
  fixture.set.mockReset();
  fixture.getUser.mockReset();
  fixture.signIn.mockReset();
  fixture.adapters.length = 0;
  fixture.cookies.clear();
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://fixture.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'test-public-key');
  vi.stubEnv('SITE_URL', 'https://edupilot.example');
});
afterEach(() => vi.unstubAllEnvs());

describe('Server session persistence', () => {
  it.each([false, true])(
    'enforces secure session cookies at sign-in (remember=%s)',
    async (rememberMe) => {
      await serverAuth({ rememberMe });
      fixture.adapters[0]!.setAll([tokenCookie]);
      const options = fixture.set.mock.calls[0]![2] as CookieOptions;
      expect(options).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
      expect(options.expires).toBeUndefined();
      expect(options.maxAge).toBe(rememberMe ? REMEMBER_SECONDS : undefined);
      expect(fixture.set).toHaveBeenCalledWith(
        SESSION_PREFERENCE_COOKIE,
        rememberMe ? 'persistent' : 'session',
        expect.any(Object),
      );
    },
  );

  it('does not upgrade a session cookie to a persistent cookie during server refresh', async () => {
    fixture.cookies.set(SESSION_PREFERENCE_COOKIE, 'session');
    await serverAuth();
    fixture.adapters[0]!.setAll([tokenCookie]);
    expect(fixture.set.mock.calls[0]![2]).not.toHaveProperty('maxAge');
  });

  it('keeps remembered sessions persistent during server refresh', async () => {
    fixture.cookies.set(SESSION_PREFERENCE_COOKIE, 'persistent');
    await serverAuth();
    fixture.adapters[0]!.setAll([tokenCookie]);
    expect(fixture.set.mock.calls[0]![2]).toHaveProperty('maxAge', REMEMBER_SECONDS);
  });

  it('preserves cookie deletions and clears the preference on sign-out', async () => {
    await serverAuth({ rememberMe: true });
    fixture.adapters[0]!.setAll([{ ...tokenCookie, value: '', options: { maxAge: 0 } }]);
    expect(fixture.set).toHaveBeenCalledWith(
      tokenCookie.name,
      '',
      expect.objectContaining({ maxAge: 0, httpOnly: true }),
    );
    expect(fixture.set).toHaveBeenCalledWith(
      SESSION_PREFERENCE_COOKIE,
      '',
      expect.objectContaining({ maxAge: 0 }),
    );
  });

  it.each([false, true])(
    'preserves persistence and refreshed cookies on authenticated login redirects (remember=%s)',
    async (rememberMe) => {
      fixture.getUser.mockImplementation(async () => {
        fixture.adapters.at(-1)!.setAll([tokenCookie]);
        return {
          data: { user: { id: 'fixture-student', email_confirmed_at: '2026-11-08T12:00:00Z' } },
        };
      });
      const request = new NextRequest('https://edupilot.example/login', {
        headers: {
          cookie: `${SESSION_PREFERENCE_COOKIE}=${rememberMe ? 'persistent' : 'session'}`,
        },
      });
      const response = await proxy(request);
      expect(response.headers.get('location')).toBe('https://edupilot.example/dashboard');
      const cookie = response.cookies.get(tokenCookie.name)!;
      expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
      expect(cookie.maxAge).toBe(rememberMe ? REMEMBER_SECONDS : undefined);
      expect(request.cookies.get(tokenCookie.name)?.value).toBe('fixture-session');
    },
  );

  it('clears revoked sessions on unauthenticated redirects', async () => {
    fixture.getUser.mockImplementation(async () => {
      fixture.adapters.at(-1)!.setAll([{ ...tokenCookie, value: '', options: { maxAge: 0 } }]);
      return { data: { user: null } };
    });
    const response = await proxy(new NextRequest('https://edupilot.example/dashboard'));
    expect(response.headers.get('location')).toBe('https://edupilot.example/login');
    expect(response.cookies.get(tokenCookie.name)).toMatchObject({ value: '', maxAge: 0 });
  });

  it('leaves cookie preferences untouched when credentials are rejected', async () => {
    fixture.signIn.mockResolvedValue({ error: { code: 'invalid_credentials' } });
    const response = await POST(
      new Request('https://edupilot.example/api/auth/login', {
        method: 'POST',
        headers: { Origin: 'https://edupilot.example' },
        body: JSON.stringify({
          email: 'fixture@example.test',
          password: 'test-password',
          rememberMe: true,
        }),
      }),
      { params: Promise.resolve({ action: 'login' }) },
    );
    expect(response.status).toBe(401);
    expect(fixture.set).not.toHaveBeenCalled();
  });

  it('does not claim successful login when session cookies cannot be written', async () => {
    fixture.set.mockImplementation(() => {
      throw new Error('private cookie-store detail');
    });
    fixture.signIn.mockImplementation(async () => {
      fixture.adapters.at(-1)!.setAll([tokenCookie]);
      return { error: null };
    });
    const response = await POST(
      new Request('https://edupilot.example/api/auth/login', {
        method: 'POST',
        headers: { Origin: 'https://edupilot.example' },
        body: JSON.stringify({
          email: 'fixture@example.test',
          password: 'test-password',
          rememberMe: true,
        }),
      }),
      { params: Promise.resolve({ action: 'login' }) },
    );
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('private cookie-store detail');
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { frontendPreview } from '../lib/app-mode';
import { authConfigured, serverAuth } from '../lib/supabase/server';
import { proxy } from '../proxy';
import { POST as authPost } from '../app/api/auth/[action]/route';
import { GET as backendGet } from '../app/api/backend/[...path]/route';
import { GET as callback } from '../app/auth/callback/route';
import StudentLayout from '../app/(student)/layout';
import RegisterPage from '../app/(auth)/register/page';
import VerifyPage from '../app/(auth)/verify-email/page';
import ForgotPage from '../app/(auth)/forgot-password/page';
import ResetPage from '../app/(auth)/reset-password/page';
import { signIn } from '../features/auth/services/login';
import { accountRequest } from '../features/auth/services/account';

const mocks = vi.hoisted(() => ({
  client: vi.fn(),
  cookies: vi.fn(),
  getUser: vi.fn(),
  getSession: vi.fn(),
  execute: vi.fn(),
  fetch: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@supabase/ssr', () => ({ createServerClient: mocks.client }));
vi.mock('next/headers', () => ({ cookies: mocks.cookies }));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error('redirect:' + path);
  },
}));
vi.mock('@/features/auth/server/auth-actions', () => ({ executeAuthAction: mocks.execute }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('NEXT_PUBLIC_APP_MODE', 'preview');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://fixture.supabase.test');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'fixture-public-key');
  vi.stubEnv('AUTH_FLOW_SECRET', 'fixture-only-secret-with-at-least-32-characters');
  vi.stubEnv('SITE_URL', 'http://localhost:3000');
  vi.stubGlobal('fetch', mocks.fetch);
  mocks.cookies.mockResolvedValue({ get: () => undefined, getAll: () => [], set: vi.fn() });
  mocks.client.mockReturnValue({ auth: { getUser: mocks.getUser, getSession: mocks.getSession } });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Frontend preview service boundaries', () => {
  it('defaults to disconnected mode unless connected is explicitly selected', () => {
    for (const mode of ['', undefined, 'preview', 'unknown']) {
      vi.stubEnv('NEXT_PUBLIC_APP_MODE', mode);
      expect(frontendPreview()).toBe(true);
      expect(authConfigured()).toBe(false);
    }
    vi.stubEnv('NEXT_PUBLIC_APP_MODE', 'connected');
    expect(frontendPreview()).toBe(false);
    expect(authConfigured()).toBe(true);
  });

  it('opens preview pages without creating or refreshing a provider session', async () => {
    const response = await proxy(new NextRequest('http://localhost:3000/dashboard'));
    expect(response.headers.get('location')).toBeNull();
    expect(await StudentLayout({ children: 'Preview content' })).toBeDefined();
    await RegisterPage();
    await VerifyPage({ searchParams: Promise.resolve({ notice: 'verified' }) });
    await ForgotPage();
    await ResetPage({ searchParams: Promise.resolve({}) });
    await expect(serverAuth()).rejects.toThrow('not configured');
    expect(mocks.cookies).not.toHaveBeenCalled();
    expect(mocks.client).not.toHaveBeenCalled();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it('blocks both gateways and callback exchanges even when service keys are present', async () => {
    const auth = await authPost(
      new Request('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: { Origin: 'http://localhost:3000' },
        body: '{}',
      }),
      { params: Promise.resolve({ action: 'register' }) },
    );
    const backend = await backendGet(
      new Request('http://localhost:3000/api/backend/v1/students/me'),
      { params: Promise.resolve({ path: ['v1', 'students', 'me'] }) },
    );
    for (const response of [auth, backend]) {
      expect(response.status).toBe(503);
      expect(response.headers.get('Cache-Control')).toBe('no-store');
      expect((await response.json()).error.code).toBe('FRONTEND_PREVIEW');
    }
    const result = await callback(
      new Request('http://localhost:3000/auth/callback?code=fixture-code&type=recovery'),
    );
    expect(result.headers.get('location')).toBe('http://localhost:3000/reset-password');
    expect(mocks.execute).not.toHaveBeenCalled();
    expect(mocks.cookies).not.toHaveBeenCalled();
    expect(mocks.client).not.toHaveBeenCalled();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it('blocks accidental browser transport calls before any service request', async () => {
    await expect(
      signIn({ email: 'student@example.test', password: 'fixture-only-password' }),
    ).rejects.toThrow('disconnected');
    await expect(
      accountRequest('forgot-password', { email: 'student@example.test' }),
    ).rejects.toThrow('disconnected');
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it('retains verified-session gates when connected mode is restored', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_MODE', 'connected');
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    await expect(StudentLayout({ children: 'Private content' })).rejects.toThrow('redirect:/login');
    mocks.getUser.mockResolvedValue({
      data: { user: { id: 'fixture-user', email_confirmed_at: null } },
    });
    await expect(StudentLayout({ children: 'Private content' })).rejects.toThrow(
      'redirect:/verify-email',
    );
    const response = await backendGet(
      new Request('http://localhost:3000/api/backend/v1/students/me'),
      { params: Promise.resolve({ path: ['v1', 'students', 'me'] }) },
    );
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe('EMAIL_NOT_VERIFIED');
    const gated = await proxy(new NextRequest('http://localhost:3000/dashboard'));
    expect(gated.headers.get('location')).toBe('http://localhost:3000/verify-email');
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../app/api/auth/[action]/route';
import { authResponseSchema } from '@edupilot/validators';
import { authRateLimiter } from '../features/auth/server/auth-rate-limit';

const session = vi.hoisted(() => ({
  authConfigured: vi.fn(),
  serverAuth: vi.fn(),
  cookies: new Map<string, string>(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => session);
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      session.cookies.has(name) ? { value: session.cookies.get(name) } : undefined,
    set: (name: string, value: string) => session.cookies.set(name, value),
  }),
}));
const origin = 'http://localhost:3000';
const context = { params: Promise.resolve({ action: 'login' }) };

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('SITE_URL', origin);
  vi.stubEnv('AUTH_FLOW_SECRET', 'fixture-only-secret-with-at-least-32-characters');
  session.cookies.clear();
  authRateLimiter.clear();
  session.authConfigured.mockReturnValue(false);
});
afterEach(() => vi.unstubAllEnvs());

function request(requestOrigin = origin) {
  return new Request(origin + '/api/auth/login', {
    method: 'POST',
    headers: { Origin: requestOrigin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'fixture@example.test', password: 'test-only-password' }),
  });
}

describe('Authentication session gateway', () => {
  it('rejects invalid email and persistence preferences before creating a provider client', async () => {
    session.authConfigured.mockReturnValue(true);
    for (const input of [
      { email: 'invalid', password: 'test-password' },
      { email: 'fixture@example.test', password: 'test-password', rememberMe: 'true' },
    ]) {
      const response = await POST(
        new Request(origin + '/api/auth/login', {
          method: 'POST',
          headers: { Origin: origin },
          body: JSON.stringify(input),
        }),
        context,
      );
      expect(response.status).toBe(400);
    }
    expect(session.serverAuth).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    'uses the validated persistence preference without forwarding it to Supabase credentials (remember=%s)',
    async (rememberMe) => {
      session.authConfigured.mockReturnValue(true);
      const signInWithPassword = vi.fn().mockResolvedValue({
        error: null,
        data: { user: { email_confirmed_at: '2026-11-08T12:00:00Z' }, session: {} },
      });
      session.serverAuth.mockResolvedValue({ auth: { signInWithPassword } });
      const response = await POST(
        new Request(origin + '/api/auth/login', {
          method: 'POST',
          headers: { Origin: origin },
          body: JSON.stringify({
            email: 'fixture@example.test',
            password: 'test-password',
            rememberMe,
          }),
        }),
        context,
      );
      expect(session.serverAuth).toHaveBeenCalledWith({ rememberMe });
      expect(signInWithPassword).toHaveBeenCalledWith({
        email: 'fixture@example.test',
        password: 'test-password',
      });
      expect(response.status).toBe(200);
      expect((await response.json()).redirect).toBe('/dashboard');
    },
  );

  it('reports unavailable recovery instead of claiming a reset request succeeded', async () => {
    session.authConfigured.mockReturnValue(true);
    session.serverAuth.mockResolvedValue({
      auth: { resetPasswordForEmail: async () => ({ error: { code: 'request_timeout' } }) },
    });
    const reset = new Request(origin + '/api/auth/forgot-password', {
      method: 'POST',
      headers: { Origin: origin },
      body: JSON.stringify({ email: 'fixture@example.test' }),
    });
    const response = await POST(reset, { params: Promise.resolve({ action: 'forgot-password' }) });
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe('SERVICE_UNAVAILABLE');
  });

  it('keeps recovery responses neutral when no account exists', async () => {
    session.authConfigured.mockReturnValue(true);
    session.serverAuth.mockResolvedValue({
      auth: { resetPasswordForEmail: async () => ({ error: { code: 'user_not_found' } }) },
    });
    const reset = new Request(origin + '/api/auth/forgot-password', {
      method: 'POST',
      headers: { Origin: origin },
      body: JSON.stringify({ email: 'fixture@example.test' }),
    });
    const response = await POST(reset, { params: Promise.resolve({ action: 'forgot-password' }) });
    expect(response.status).toBe(200);
    expect((await response.json()).message).toContain('If an account exists');
  });

  it('rejects cross-origin mutations before accessing a session', async () => {
    const response = await POST(request('https://external.example'), context);
    expect(response.status).toBe(403);
    expect(authResponseSchema.safeParse(await response.json()).success).toBe(true);
    expect(session.serverAuth).not.toHaveBeenCalled();
  });

  it('returns a structured, non-cacheable configuration error', async () => {
    const response = await POST(request(), context);
    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect((await response.json()).error.code).toBe('SERVICE_UNAVAILABLE');
  });

  it('sanitizes authentication provider exceptions', async () => {
    session.authConfigured.mockReturnValue(true);
    session.serverAuth.mockRejectedValue(new Error('private-provider-detail'));
    const response = await POST(request(), context);
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain('private-provider-detail');
  });

  it('returns rejected credentials as a validated error instead of an apparent success', async () => {
    session.authConfigured.mockReturnValue(true);
    session.serverAuth.mockResolvedValue({
      auth: { signInWithPassword: async () => ({ error: { message: 'private-provider-detail' } }) },
    });
    const response = await POST(request(), context);
    const body = await response.json();
    expect(response.status).toBe(401);
    expect(authResponseSchema.safeParse(body).success).toBe(true);
    expect(body.error.code).toBe('UNAUTHORIZED');
    expect(JSON.stringify(body)).not.toContain('private-provider-detail');
  });
});

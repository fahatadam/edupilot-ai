import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  openAuthFlow,
  sealAuthFlow,
  accountFlowsConfigured,
  accountCallbackOrigin,
} from '../lib/auth-flow';
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({ authConfigured: () => true, serverAuth: vi.fn() }));
beforeEach(() => vi.stubEnv('AUTH_FLOW_SECRET', 'fixture-only-secret-with-at-least-32-characters'));
afterEach(() => vi.unstubAllEnvs());
describe('Encrypted temporary account state', () => {
  it('requires an explicit callback origin in production and permits loopback development', () => {
    vi.stubEnv('SITE_URL', '');
    vi.stubEnv('NODE_ENV', 'production');
    expect(accountCallbackOrigin()).toBeNull();
    expect(accountFlowsConfigured()).toBe(false);
    vi.stubEnv('SITE_URL', 'https://edupilot.example');
    expect(accountCallbackOrigin()).toBe('https://edupilot.example');
    expect(accountFlowsConfigured()).toBe(true);
    vi.stubEnv('SITE_URL', 'http://localhost:3000');
    expect(accountCallbackOrigin()).toBe('http://localhost:3000');
    vi.stubEnv('SITE_URL', '');
    vi.stubEnv('NODE_ENV', 'development');
    expect(accountCallbackOrigin()).toBe('http://localhost:3000');
  });
  it.each([
    'invalid-origin',
    'http://edupilot.example',
    'https://user:secret@edupilot.example',
    'https://edupilot.example/register',
    'https://edupilot.example?next=somewhere',
    'https://edupilot.example#fragment',
  ])('rejects invalid or ambiguous callback configuration: %s', (site) => {
    vi.stubEnv('SITE_URL', site);
    expect(accountCallbackOrigin()).toBeNull();
    expect(accountFlowsConfigured()).toBe(false);
  });
  it('conceals email addresses and accepts only the intended flow kind', () => {
    const flow = {
      kind: 'verification' as const,
      email: 'student@example.test',
      availableAt: Date.now() + 60000,
      expiresAt: Date.now() + 86400000,
    };
    const cookie = sealAuthFlow(flow);
    expect(cookie).not.toContain(flow.email);
    expect(openAuthFlow(cookie, 'verification')).toEqual(flow);
    expect(openAuthFlow(cookie, 'recovery-request')).toBeNull();
  });
  it('rejects tampered, expired, malformed and oversized cookies', () => {
    const expired = sealAuthFlow({
      kind: 'verification',
      email: 'student@example.test',
      availableAt: Date.now() - 60000,
      expiresAt: Date.now() - 1000,
    });
    expect(openAuthFlow(expired, 'verification')).toBeNull();
    const valid = sealAuthFlow({
      kind: 'verification',
      email: 'student@example.test',
      availableAt: Date.now() + 60000,
      expiresAt: Date.now() + 100000,
    });
    expect(openAuthFlow('A' + valid.slice(1), 'verification')).toBeNull();
    expect(openAuthFlow('abc', 'verification')).toBeNull();
    expect(openAuthFlow('x'.repeat(4097), 'verification')).toBeNull();
  });
  it('rejects cookies encrypted with a different key and placeholder configuration', () => {
    const cookie = sealAuthFlow({
      kind: 'verification',
      email: 'student@example.test',
      availableAt: Date.now() + 60000,
      expiresAt: Date.now() + 100000,
    });
    vi.stubEnv('AUTH_FLOW_SECRET', 'different-fixture-secret-with-32-characters');
    expect(openAuthFlow(cookie, 'verification')).toBeNull();
    vi.stubEnv('AUTH_FLOW_SECRET', 'replace-with-a-unique-random-secret-of-at-least-32-characters');
    expect(accountFlowsConfigured()).toBe(false);
  });
});

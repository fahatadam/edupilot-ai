import { describe, it, expect, vi, afterEach } from 'vitest';
import { ApiClient, ApiError } from '../src';
afterEach(() => vi.unstubAllGlobals());
describe('API client', () => {
  it('attaches a token to authenticated requests', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'ok' })));
    vi.stubGlobal('fetch', fetcher);
    await new ApiClient('http://localhost:4000', async () => 'test-access-token').request(
      '/v1/health',
    );
    const options = fetcher.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(options.headers).get('Authorization')).toBe('Bearer test-access-token');
  });
  it('preserves sanitized error and request correlation', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: { code: 'UNAUTHORIZED', message: 'Sign in.', requestId: 'test-id' },
          }),
          { status: 401 },
        ),
      ),
    );
    await expect(new ApiClient('/api/backend', async () => null).profile()).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
      requestId: 'test-id',
    });
  });
  it('turns network failures into a useful error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('socket details')));
    await expect(new ApiClient('/api/backend', async () => null).profile()).rejects.toBeInstanceOf(
      ApiError,
    );
  });
});

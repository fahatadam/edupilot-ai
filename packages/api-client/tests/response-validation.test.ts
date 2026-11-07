import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '../src';

afterEach(() => vi.unstubAllGlobals());

describe('Successful API responses are untrusted', () => {
  it('rejects invalid student records without exposing upstream content', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ id: 'invalid', secret: 'private-upstream-content' }), {
          headers: { 'X-Request-Id': 'trace-id' },
        }),
      ),
    );
    await expect(new ApiClient('/api/backend', async () => null).profile()).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      requestId: 'trace-id',
    });
    await expect(new ApiClient('/api/backend', async () => null).profile()).rejects.not.toThrow(
      'private-upstream-content',
    );
  });

  it('rejects unsafe URLs even in successful portfolio responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(
            JSON.stringify([
              {
                id: '20000000-0000-4000-8000-000000000001',
                title: 'Test project',
                description: 'Test fixture description',
                visibility: 'public',
                project_url: 'javascript:alert(1)',
                created_at: '2026-11-07T12:00:00Z',
              },
            ]),
          ),
        ),
      ),
    );
    await expect(new ApiClient('/api/backend', async () => null).portfolio()).rejects.toMatchObject(
      { code: 'INVALID_RESPONSE' },
    );
  });

  it('accepts empty course catalogues as a real empty state', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[]')));
    await expect(new ApiClient('/api/backend', async () => null).courses()).resolves.toEqual([]);
  });
});

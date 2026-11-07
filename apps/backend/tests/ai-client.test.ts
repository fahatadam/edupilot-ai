import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { AiEngineClient } from '../dist/integrations/ai-engine/ai-engine.client';
const input = {
  studentId: '20000000-0000-4000-8000-000000000001',
  agent: 'edututor' as const,
  message: 'Private question',
  history: [],
  context: { studyLevel: 200, careerGoal: null },
};
const config = new ConfigService({
  AI_ENGINE_URL: 'http://internal-engine:8000',
  AI_ENGINE_SHARED_SECRET: 'test-only-internal-secret-000000000000',
  AI_TIMEOUT_MS: 1000,
});
afterEach(() => vi.unstubAllGlobals());
describe('Internal AI client', () => {
  it('authenticates requests and propagates correlation', async () => {
    const mocked = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          content: 'Integration fixture only',
          provider: 'test',
          model: 'fixture',
        }),
      ),
    );
    vi.stubGlobal('fetch', mocked);
    await new AiEngineClient(config).respond(input, 'correlation-id');
    const options = mocked.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(options.headers).get('Authorization')).toBe(
      'Bearer test-only-internal-secret-000000000000',
    );
    expect(new Headers(options.headers).get('X-Request-Id')).toBe('correlation-id');
  });
  it('rejects invalid provider responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ content: '' }))),
    );
    await expect(new AiEngineClient(config).respond(input, 'id')).rejects.toThrow(
      'invalid response',
    );
  });
  it('reports missing provider configuration without fabricating content', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 503 })));
    await expect(new AiEngineClient(config).respond(input, 'id')).rejects.toThrow('not available');
  });
  it('sanitizes connection failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('secret prompt socket dump')));
    await expect(new AiEngineClient(config).respond(input, 'id')).rejects.toThrow(
      'temporarily unavailable',
    );
  });
  it('fails when service authentication is not configured', async () => {
    await expect(new AiEngineClient(new ConfigService({})).respond(input, 'id')).rejects.toThrow(
      'not configured',
    );
  });
});

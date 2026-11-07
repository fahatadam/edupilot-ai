import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { it, expect } from 'vitest';
import { AiEngineClient } from '../../apps/backend/dist/integrations/ai-engine/ai-engine.client';
const backendRequire = createRequire(new URL('../../apps/backend/package.json', import.meta.url));
backendRequire('reflect-metadata');
const { ConfigService } = backendRequire('@nestjs/config') as {
  ConfigService: new (
    configuration: Record<string, unknown>,
  ) => ConstructorParameters<typeof AiEngineClient>[0];
};
it('backend sends an authenticated, validated HTTP request to an internal engine contract', async () => {
  let authorization = '',
    correlation = '';
  const server = createServer((req, res) => {
    authorization = String(req.headers.authorization);
    correlation = String(req.headers['x-request-id']);
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        content: 'HTTP integration test fixture',
        provider: 'test',
        model: 'fixture',
      }),
    );
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const port = (server.address() as AddressInfo).port;
    const client = new AiEngineClient(
      new ConfigService({
        AI_ENGINE_URL: 'http://127.0.0.1:' + port,
        AI_ENGINE_SHARED_SECRET: 'test-only-internal-secret-000000000000',
        AI_TIMEOUT_MS: 2000,
      }),
    );
    const result = await client.respond(
      {
        studentId: '20000000-0000-4000-8000-000000000001',
        agent: 'edututor',
        message: 'Test request',
        history: [],
        context: { studyLevel: null, careerGoal: null },
      },
      'test-correlation',
    );
    expect(result.provider).toBe('test');
    expect(authorization).toContain('Bearer test-only');
    expect(correlation).toBe('test-correlation');
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

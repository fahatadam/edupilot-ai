import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { it, expect } from 'vitest';
import { AiEngineClient } from '../../apps/backend/dist/integrations/ai-engine/ai-engine.client';
import type { StreamingEvent } from '../../apps/backend/dist/integrations/ai-engine/streaming';

const backendRequire = createRequire(new URL('../../apps/backend/package.json', import.meta.url));
backendRequire('reflect-metadata');
const { ConfigService } = backendRequire('@nestjs/config') as {
  ConfigService: new (
    configuration: Record<string, unknown>,
  ) => ConstructorParameters<typeof AiEngineClient>[0];
};

function sseFrame(event: Record<string, unknown>): string {
  return `id: ${event.sequence}\nevent: ${event.event}\ndata: ${JSON.stringify(event)}\n\n`;
}

it('streams fragmented SSE events incrementally with auth and correlation headers', async () => {
  let authorization = '';
  let correlation = '';
  let path = '';

  const server = createServer((req, res) => {
    authorization = String(req.headers.authorization);
    correlation = String(req.headers['x-request-id']);
    path = String(req.url);
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
    });

    const events = [
      {
        event: 'stream_start',
        request_id: 'req-stream-1',
        conversation_id: '30000000-0000-4000-8000-000000000009',
        sequence: 0,
        data: { provider: 'mock', model: 'mock-v1' },
        timestamp: '2026-12-21T12:00:00Z',
      },
      {
        event: 'content_delta',
        request_id: 'req-stream-1',
        conversation_id: '30000000-0000-4000-8000-000000000009',
        sequence: 1,
        data: { text: 'Hello ' },
        timestamp: '2026-12-21T12:00:01Z',
      },
      {
        event: 'content_delta',
        request_id: 'req-stream-1',
        conversation_id: '30000000-0000-4000-8000-000000000009',
        sequence: 2,
        data: { text: 'student!' },
        timestamp: '2026-12-21T12:00:02Z',
      },
      {
        event: 'stream_complete',
        request_id: 'req-stream-1',
        conversation_id: '30000000-0000-4000-8000-000000000009',
        sequence: 3,
        data: { finish_reason: 'stop' },
        timestamp: '2026-12-21T12:00:03Z',
      },
    ];

    const joined = ': heartbeat\n\n' + events.map(sseFrame).join('');
    // Intentionally split mid-frame across TCP chunks to verify incremental SSE parsing.
    const midpoint = Math.floor(joined.length / 2);
    res.write(joined.slice(0, midpoint));
    setTimeout(() => {
      res.write(joined.slice(midpoint));
      res.end();
    }, 15);
  });

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const port = (server.address() as AddressInfo).port;
    const client = new AiEngineClient(
      new ConfigService({
        AI_ENGINE_URL: 'http://127.0.0.1:' + port,
        AI_ENGINE_SHARED_SECRET: 'test-only-internal-secret-000000000000',
        AI_TIMEOUT_MS: 5000,
      }),
    );

    const received: StreamingEvent[] = [];
    for await (const ev of client.stream(
      {
        studentId: '20000000-0000-4000-8000-000000000001',
        agent: 'edututor',
        message: 'Greet me',
        conversationId: '30000000-0000-4000-8000-000000000009',
        history: [],
        context: { studyLevel: null, careerGoal: null },
      },
      'req-stream-1',
    )) {
      received.push(ev);
    }

    expect(path).toBe('/v1/agents/stream');
    expect(authorization).toContain('Bearer test-only');
    expect(correlation).toBe('req-stream-1');
    expect(received.map((e) => e.event)).toEqual([
      'stream_start',
      'content_delta',
      'content_delta',
      'stream_complete',
    ]);
    const text = received
      .filter((e) => e.event === 'content_delta')
      .map((e) => String(e.data.text))
      .join('');
    expect(text).toBe('Hello student!');
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

it('propagates downstream AbortSignal cancellation to upstream SSE server', async () => {
  let serverClosed = false;
  const server = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8' });
    res.write(
      sseFrame({
        event: 'stream_start',
        request_id: 'req-abort-1',
        sequence: 0,
        data: {},
        timestamp: '2026-12-21T12:00:00Z',
      }),
    );
    const interval = setInterval(() => {
      if (res.writableEnded) {
        clearInterval(interval);
        return;
      }
      res.write(
        sseFrame({
          event: 'content_delta',
          request_id: 'req-abort-1',
          sequence: 1,
          data: { text: 'tick ' },
          timestamp: '2026-12-21T12:00:01Z',
        }),
      );
    }, 20);
    res.on('close', () => {
      serverClosed = true;
      clearInterval(interval);
    });
  });

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const port = (server.address() as AddressInfo).port;
    const client = new AiEngineClient(
      new ConfigService({
        AI_ENGINE_URL: 'http://127.0.0.1:' + port,
        AI_ENGINE_SHARED_SECRET: 'test-only-internal-secret-000000000000',
        AI_TIMEOUT_MS: 5000,
      }),
    );

    const abortController = new AbortController();
    const received: StreamingEvent[] = [];
    for await (const ev of client.stream(
      {
        studentId: '20000000-0000-4000-8000-000000000001',
        agent: 'edututor',
        message: 'Long stream',
        history: [],
        context: { studyLevel: null, careerGoal: null },
      },
      'req-abort-1',
      abortController.signal,
    )) {
      received.push(ev);
      if (ev.event === 'content_delta') {
        abortController.abort();
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(received[0]?.event).toBe('stream_start');
    expect(serverClosed).toBe(true);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

it('fails explicitly on upstream 503 without fabricating stream events', async () => {
  const server = createServer((_req, res) => {
    res.writeHead(503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Not ready' } }));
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

    await expect(async () => {
      const iter = client.stream(
        {
          studentId: '20000000-0000-4000-8000-000000000001',
          agent: 'edututor',
          message: 'Test 503',
          history: [],
          context: { studyLevel: null, careerGoal: null },
        },
        'req-503',
      );
      await iter.next();
    }).rejects.toThrow(/not available/i);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

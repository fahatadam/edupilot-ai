import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readJsonBody } from '../../apps/web/lib/request-body.ts';

test('accepts a valid multilingual message within the character contract', async () => {
  const body = { message: '学'.repeat(8000), agent: 'edututor' };
  const request = new Request('http://localhost/api/backend/v1/ai/messages', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  assert.deepEqual(await readJsonBody(request), body);
});

test('rejects oversized streamed input without a Content-Length header', async () => {
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('x'.repeat(40001)));
      controller.close();
    },
  });
  const request = new Request('http://localhost/api/backend/v1/ai/messages', {
    method: 'POST',
    body: stream,
    duplex: 'half',
  });
  await assert.rejects(
    () => readJsonBody(request),
    (error) => error.status === 413,
  );
});

test('rejects invalid JSON without echoing confidential content', async () => {
  const request = new Request('http://localhost/api/backend/v1/ai/messages', {
    method: 'POST',
    body: 'private-broken-prompt',
  });
  await assert.rejects(
    () => readJsonBody(request),
    (error) => error.status === 400 && !error.message.includes('private-broken-prompt'),
  );
});

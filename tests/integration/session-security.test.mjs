import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sameOrigin, safeNext } from '../../apps/web/lib/security.ts';
test('callback redirects preserve local destinations', () =>
  assert.equal(safeNext('/onboarding'), '/onboarding'));
test('callback redirects reject absolute external URLs', () =>
  assert.equal(safeNext('https://external.example'), '/dashboard'));
test('callback redirects reject protocol-relative external URLs', () =>
  assert.equal(safeNext('//external.example'), '/dashboard'));
test('callback redirects reject backslash authority confusion', () =>
  assert.equal(safeNext('/\\external.example'), '/dashboard'));
test('callback redirects use a known fallback for missing destinations', () =>
  assert.equal(safeNext(null, '/login'), '/login'));
test('session mutations accept the matching origin', () =>
  assert.equal(
    sameOrigin(
      new Request('http://localhost:3000/api/auth/login', {
        headers: { Origin: 'http://localhost:3000' },
      }),
    ),
    true,
  ));
test('session mutations reject cross-origin requests', () =>
  assert.equal(
    sameOrigin(
      new Request('http://localhost:3000/api/auth/login', {
        headers: { Origin: 'https://external.example' },
      }),
    ),
    false,
  ));
test('session mutations reject missing origin headers', () =>
  assert.equal(sameOrigin(new Request('http://localhost:3000/api/auth/logout')), false));

import { readJsonBody } from '../../apps/web/lib/request-body.ts';
test('callback redirects reject newline authority confusion', () =>
  assert.equal(safeNext('/\n/external.example'), '/dashboard'));
test('callback redirects reject tab and carriage-return authority confusion', () =>
  assert.equal(safeNext('/\t\r/external.example'), '/dashboard'));
test('callback redirects preserve local query and fragment destinations', () =>
  assert.equal(safeNext('/dashboard?tab=projects#intro'), '/dashboard?tab=projects#intro'));
test('request bodies decode valid JSON', async () =>
  assert.deepEqual(
    await readJsonBody(
      new Request('http://localhost/api', { method: 'POST', body: '{"value":1}' }),
    ),
    { value: 1 },
  ));
test('request bodies reject malformed JSON', async () =>
  assert.rejects(
    () => readJsonBody(new Request('http://localhost/api', { method: 'POST', body: '{' })),
    { status: 400 },
  ));
test('request bodies enforce streamed size without a supplied length', async () =>
  assert.rejects(
    () =>
      readJsonBody(
        new Request('http://localhost/api', { method: 'POST', body: '"' + 'a'.repeat(100) + '"' }),
        20,
      ),
    { status: 413 },
  ));
test('request bodies count UTF-8 bytes rather than characters', async () =>
  assert.rejects(
    () =>
      readJsonBody(
        new Request('http://localhost/api', {
          method: 'POST',
          body: JSON.stringify('\u5b66\u5b66\u5b66\u5b66'),
        }),
        10,
      ),
    { status: 413 },
  ));

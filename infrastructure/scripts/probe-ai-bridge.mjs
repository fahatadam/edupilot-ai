import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import assert from 'node:assert/strict';
const root = path.resolve(import.meta.dirname, '../..');
const require = createRequire(path.join(root, 'apps/backend/package.json'));
const { ConfigService } = require('@nestjs/config');
const { AiEngineClient } = require(
  path.join(root, 'apps/backend/dist/integrations/ai-engine/ai-engine.client.js'),
);
const secret = 'test-only-bridge-secret-000000000000000000',
  port = 8049;
const virtualPython = path.join(
  root,
  'apps/intelligence/.venv',
  process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
);
const python = process.argv[2] ?? (existsSync(virtualPython) ? virtualPython : 'python');
const engine = spawn(
  python,
  [
    '-m',
    'uvicorn',
    'app.main:app',
    '--host',
    '127.0.0.1',
    '--port',
    String(port),
    '--no-access-log',
  ],
  {
    cwd: path.join(root, 'apps/intelligence'),
    windowsHide: true,
    stdio: 'ignore',
    env: {
      ...process.env,
      APP_ENV: 'test',
      MODEL_PROVIDER: 'disabled',
      OPENAI_API_KEY: '',
      AI_ENGINE_SHARED_SECRET: secret,
    },
  },
);
try {
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (engine.exitCode !== null)
      throw new Error('AI engine did not start. Install Python dependencies.');
    try {
      ready = (await fetch('http://127.0.0.1:' + port + '/health')).ok;
    } catch {
      // The process may still be starting; retry its operational health endpoint.
    }
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assert.ok(ready, 'Engine health did not become available');
  const unauthorized = await fetch('http://127.0.0.1:' + port + '/v1/agents/respond', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(unauthorized.status, 401);
  const client = new AiEngineClient(
    new ConfigService({
      AI_ENGINE_URL: 'http://127.0.0.1:' + port,
      AI_ENGINE_SHARED_SECRET: secret,
      AI_TIMEOUT_MS: 2000,
    }),
  );
  await assert.rejects(
    () =>
      client.respond(
        {
          studentId: '20000000-0000-4000-8000-000000000001',
          agent: 'edututor',
          message: 'Bridge test',
          history: [],
          context: { studyLevel: null, careerGoal: null },
        },
        '50000000-0000-4000-8000-000000000001',
      ),
    (error) => error.getStatus?.() === 503,
  );
  console.log(
    'Real FastAPI bridge verified: unauthenticated requests rejected; missing provider fails explicitly.',
  );
} finally {
  engine.kill();
}

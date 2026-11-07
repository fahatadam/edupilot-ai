import 'reflect-metadata';
import { createRequire } from 'node:module';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
// Load one native CommonJS graph so Nest provider overrides match decorator identities.
const require = createRequire(import.meta.url);
const { AppModule } = require('../dist/app.module.js') as typeof import('../dist/app.module');
const { TokenVerifier } =
  require('../dist/modules/auth/token-verifier.service.js') as typeof import('../dist/modules/auth/token-verifier.service');
const { DatabaseService } =
  require('../dist/database/database.service.js') as typeof import('../dist/database/database.service');
const { configureApplication } =
  require('../dist/bootstrap.js') as typeof import('../dist/bootstrap');
let app: INestApplication;
beforeAll(async () => {
  const mod = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(TokenVerifier)
    .useValue({
      verify: async (token: string) => ({
        id: '20000000-0000-4000-8000-000000000001',
        token,
        role: token === 'institution' ? 'institutional' : 'student',
      }),
    })
    .overrideProvider(DatabaseService)
    .useValue({ forStudent: () => ({ request: async () => [] }) })
    .compile();
  app = mod.createNestApplication({ bodyParser: false });
  configureApplication(app);
  await app.init();
}, 30000);
afterAll(async () => {
  await app?.close();
});
describe('Versioned API access', () => {
  it('exposes an operational health endpoint without secrets', async () => {
    const res = await request(app.getHttpServer()).get('/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', service: 'edupilot-backend' });
  });
  it('rejects unauthenticated student requests', async () => {
    const res = await request(app.getHttpServer()).get('/v1/students/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
  it('does not grant institutions access to student consultations', async () => {
    const res = await request(app.getHttpServer())
      .get('/v1/ai/conversations?agent=mentor')
      .set('Authorization', 'Bearer institution');
    expect(res.status).toBe(403);
  });
  it('rejects browser supplied student IDs and invalid input', async () => {
    const res = await request(app.getHttpServer())
      .post('/v1/ai/messages')
      .set('Authorization', 'Bearer test-student')
      .send({ agent: 'edututor', message: 'Question', studentId: 'another-student' });
    expect(res.status).toBe(400);
  });
  it('rejects invalid UUID route parameters', async () => {
    const res = await request(app.getHttpServer())
      .get('/v1/ai/conversations/not-a-uuid/messages')
      .set('Authorization', 'Bearer test-student');
    expect(res.status).toBe(400);
  });
});

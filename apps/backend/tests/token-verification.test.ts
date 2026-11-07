import 'reflect-metadata';
import { generateKeyPair, exportJWK, createLocalJWKSet, SignJWT } from 'jose';
import { describe, it, expect } from 'vitest';
import { verifySupabaseToken } from '../dist/modules/auth/token-verifier.service';
const issuer = 'https://example.supabase.co/auth/v1';
const student = '20000000-0000-4000-8000-000000000001';
describe('Independent cryptographic token verification', () => {
  it('accepts a signed Supabase token and ignores user-controlled role metadata', async () => {
    const { privateKey, publicKey } = await generateKeyPair('ES256');
    const key = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'ES256' };
    const token = await new SignJWT({ role: 'authenticated', user_metadata: { role: 'admin' } })
      .setProtectedHeader({ alg: 'ES256', kid: 'test-key' })
      .setSubject(student)
      .setIssuer(issuer)
      .setAudience('authenticated')
      .setExpirationTime('5m')
      .sign(privateKey);
    expect(
      await verifySupabaseToken(token, createLocalJWKSet({ keys: [key] }), issuer),
    ).toMatchObject({ id: student, role: 'student' });
  });
  it('rejects a token signed by an untrusted key', async () => {
    const trusted = await generateKeyPair('ES256'),
      attacker = await generateKeyPair('ES256');
    const key = { ...(await exportJWK(trusted.publicKey)), kid: 'test-key', alg: 'ES256' };
    const token = await new SignJWT({ role: 'authenticated' })
      .setProtectedHeader({ alg: 'ES256', kid: 'test-key' })
      .setSubject(student)
      .setIssuer(issuer)
      .setAudience('authenticated')
      .setExpirationTime('5m')
      .sign(attacker.privateKey);
    await expect(
      verifySupabaseToken(token, createLocalJWKSet({ keys: [key] }), issuer),
    ).rejects.toThrow('invalid or expired');
  });
  it('rejects the wrong issuer even with a valid signature', async () => {
    const { privateKey, publicKey } = await generateKeyPair('ES256');
    const key = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'ES256' };
    const token = await new SignJWT({ role: 'authenticated' })
      .setProtectedHeader({ alg: 'ES256', kid: 'test-key' })
      .setSubject(student)
      .setIssuer('https://attacker.example')
      .setAudience('authenticated')
      .setExpirationTime('5m')
      .sign(privateKey);
    await expect(
      verifySupabaseToken(token, createLocalJWKSet({ keys: [key] }), issuer),
    ).rejects.toThrow('invalid or expired');
  });
});

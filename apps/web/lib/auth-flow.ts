import 'server-only';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { authConfigured, serverAuth } from './supabase/server';

const emailFlow = z
  .object({
    kind: z.enum(['verification', 'recovery-request']),
    email: z.email().max(254),
    expiresAt: z.number().int().positive(),
    availableAt: z.number().int().positive(),
  })
  .strict();
const resetFlow = z
  .object({
    kind: z.literal('password-reset'),
    userId: z.uuid(),
    tokenHash: z.string().regex(/^[a-f0-9]{64}$/),
    expiresAt: z.number().int().positive(),
  })
  .strict();
const flowSchema = z.union([emailFlow, resetFlow]);
export type AuthFlow = z.infer<typeof flowSchema>;
type Kind = AuthFlow['kind'];
const cookieName = (kind: Kind) => 'edupilot-' + kind;
export function accountCallbackOrigin(): string | null {
  const configured = process.env.SITE_URL;
  if (!configured) return process.env.NODE_ENV === 'production' ? null : 'http://localhost:3000';
  try {
    const site = new URL(configured);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(site.hostname);
    if (
      (site.protocol !== 'https:' && !(local && site.protocol === 'http:')) ||
      site.username ||
      site.password ||
      site.pathname !== '/' ||
      site.search ||
      site.hash
    )
      return null;
    return site.origin;
  } catch {
    return null;
  }
}
export function accountFlowsConfigured() {
  const secret = process.env.AUTH_FLOW_SECRET;
  return (
    authConfigured() &&
    !!secret &&
    secret.length >= 32 &&
    !secret.startsWith('replace-') &&
    accountCallbackOrigin() !== null
  );
}
function key() {
  const secret = process.env.AUTH_FLOW_SECRET;
  if (!secret || secret.length < 32 || secret.startsWith('replace-'))
    throw new Error('Account flow protection is not configured.');
  return createHash('sha256').update(secret).digest();
}
export function sealAuthFlow(value: AuthFlow) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([
    cipher.update(JSON.stringify(flowSchema.parse(value)), 'utf8'),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64url');
}
export function openAuthFlow(value: string | undefined, kind: Kind): AuthFlow | null {
  if (!value || value.length > 4096) return null;
  try {
    const bytes = Buffer.from(value, 'base64url');
    if (bytes.length < 29) return null;
    const decipher = createDecipheriv('aes-256-gcm', key(), bytes.subarray(0, 12));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const parsed = flowSchema.parse(
      JSON.parse(
        Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8'),
      ),
    );
    return parsed.kind === kind && parsed.expiresAt > Date.now() ? parsed : null;
  } catch {
    return null;
  }
}
export async function readAuthFlow(kind: Kind) {
  return openAuthFlow((await cookies()).get(cookieName(kind))?.value, kind);
}
export async function writeAuthFlow(value: AuthFlow) {
  (await cookies()).set(cookieName(value.kind), sealAuthFlow(value), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: Math.max(1, Math.floor((value.expiresAt - Date.now()) / 1000)),
  });
}
export async function clearAuthFlow(kind: Kind) {
  (await cookies()).set(cookieName(kind), '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}
export function tokenFingerprint(token: string) {
  return createHash('sha256').update(token).digest('hex');
}
export async function passwordResetSession() {
  return !!(await verifiedPasswordReset());
}
export async function verifiedPasswordReset() {
  if (!accountFlowsConfigured()) return null;
  const flow = await readAuthFlow('password-reset');
  if (!flow || flow.kind !== 'password-reset') return null;
  const auth = await serverAuth();
  const [
    {
      data: { user },
      error,
    },
    {
      data: { session },
    },
  ] = await Promise.all([auth.auth.getUser(), auth.auth.getSession()]);
  return !error &&
    !!user?.email_confirmed_at &&
    !!session &&
    user.id === flow.userId &&
    tokenFingerprint(session.access_token) === flow.tokenHash
    ? flow
    : null;
}

import { NextResponse } from 'next/server';
import { readJsonBody, RequestBodyError } from '@/lib/request-body';
import { z } from 'zod';
import { loginRequestSchema, registerSchema, password } from '@edupilot/validators';
import { serverAuth, authConfigured } from '@/lib/supabase/server';
import { sameOrigin } from '@/lib/security';
import { apiFailure } from '@/lib/http-response';
function authResult(
  body: { error?: string; message?: string; redirect?: '/dashboard' | '/login' },
  { status = 200 }: { status?: number } = {},
) {
  const requestId = crypto.randomUUID();
  if (body.error) {
    const codes: Record<number, string> = {
      400: 'INVALID_INPUT',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      413: 'PAYLOAD_TOO_LARGE',
      502: 'AUTH_UNAVAILABLE',
      503: 'SERVICE_UNAVAILABLE',
    };
    return apiFailure(status, codes[status] ?? 'REQUEST_FAILED', body.error, requestId);
  }
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Request-Id': requestId },
  });
}
async function authenticate(request: Request, { params }: { params: Promise<{ action: string }> }) {
  if (!sameOrigin(request))
    return authResult({ error: 'Request origin is not permitted.' }, { status: 403 });
  if (!authConfigured())
    return authResult({ error: 'Authentication is not configured yet.' }, { status: 503 });
  const { action } = await params;
  let input: unknown;
  try {
    input = await readJsonBody(request);
  } catch (error) {
    return authResult(
      { error: error instanceof RequestBodyError ? error.message : 'Invalid request.' },
      { status: error instanceof RequestBodyError ? error.status : 400 },
    );
  }
  if (action === 'login') {
    const parsed = loginRequestSchema.safeParse(input);
    if (!parsed.success)
      return authResult({ error: 'Enter a valid email and password.' }, { status: 400 });
    const { rememberMe = false, email, password: secret } = parsed.data;
    const auth = await serverAuth({ rememberMe });
    const { error } = await auth.auth.signInWithPassword({ email, password: secret });
    return authResult(
      error
        ? { error: 'Unable to sign in. Check your details and verify your email.' }
        : { message: 'Signed in.', redirect: '/dashboard' },
      { status: error ? 401 : 200 },
    );
  }
  const auth = await serverAuth();
  const site = process.env.SITE_URL ?? 'http://localhost:3000';
  if (action === 'logout') {
    const { error } = await auth.auth.signOut();
    return authResult(error ? { error: 'Unable to sign out.' } : { message: 'Signed out.' }, {
      status: error ? 502 : 200,
    });
  }
  if (action === 'register') {
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success)
      return authResult(
        { error: 'Check your name, email and password (at least 12 characters).' },
        { status: 400 },
      );
    const { email, password: secret, fullName } = parsed.data;
    const { error } = await auth.auth.signUp({
      email,
      password: secret,
      options: { data: { full_name: fullName }, emailRedirectTo: site + '/auth/callback' },
    });
    return authResult(
      error
        ? { error: 'Registration could not be completed.' }
        : { message: 'Check your email to verify your account before signing in.' },
      { status: error ? 400 : 200 },
    );
  }
  if (action === 'forgot-password') {
    const parsed = z.object({ email: z.email() }).safeParse(input);
    if (!parsed.success)
      return authResult({ error: 'Enter a valid email address.' }, { status: 400 });
    const { error } = await auth.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: site + '/auth/callback?next=/reset-password',
    });
    if (error && error.code !== 'user_not_found')
      return authResult(
        { error: 'Password recovery is temporarily unavailable. Please try again.' },
        { status: 503 },
      );
    return authResult({
      message: 'If an account exists for this email, you will receive a reset link.',
    });
  }
  if (action === 'reset-password') {
    const parsed = z.object({ password }).safeParse(input);
    if (!parsed.success)
      return authResult({ error: 'Use at least 12 characters.' }, { status: 400 });
    const {
      data: { user },
    } = await auth.auth.getUser();
    if (!user)
      return authResult(
        { error: 'Your reset link has expired. Request a new one.' },
        { status: 401 },
      );
    const { error } = await auth.auth.updateUser(parsed.data);
    if (!error) await auth.auth.signOut();
    return authResult(
      error
        ? { error: 'Unable to update your password.' }
        : { message: 'Password updated.', redirect: '/login' },
      { status: error ? 400 : 200 },
    );
  }
  return authResult({ error: 'Unknown authentication action.' }, { status: 404 });
}
export async function POST(request: Request, context: { params: Promise<{ action: string }> }) {
  try {
    return await authenticate(request, context);
  } catch {
    return authResult(
      { error: 'Account access is temporarily unavailable. Please try again.' },
      { status: 503 },
    );
  }
}

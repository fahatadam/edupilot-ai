import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { serverAuth, authConfigured } from '@/lib/supabase/server';
import { safeNext } from '@/lib/security';
export async function GET(request: Request) {
  const u = new URL(request.url);
  if (!authConfigured()) return NextResponse.redirect(new URL('/login?notice=setup', u.origin));
  const auth = await serverAuth();
  const code = u.searchParams.get('code'),
    hash = u.searchParams.get('token_hash'),
    type = u.searchParams.get('type');
  let success = false;
  if (code) success = !(await auth.auth.exchangeCodeForSession(code)).error;
  else if (hash && type && ['signup', 'recovery', 'invite', 'email', 'email_change'].includes(type))
    success = !(await auth.auth.verifyOtp({ token_hash: hash, type: type as EmailOtpType })).error;
  return NextResponse.redirect(
    new URL(
      success
        ? safeNext(
            u.searchParams.get('next'),
            type === 'recovery' ? '/reset-password' : '/onboarding',
          )
        : '/login?notice=verification-error',
      u.origin,
    ),
  );
}

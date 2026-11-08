import { NextResponse } from 'next/server';
import type { EmailOtpType, Session } from '@supabase/supabase-js';
import { serverAuth, authConfigured } from '@/lib/supabase/server';
import {
  accountFlowsConfigured,
  clearAuthFlow,
  tokenFingerprint,
  writeAuthFlow,
} from '@/lib/auth-flow';
import { safeNext } from '@/lib/security';
import { frontendPreview } from '@/lib/app-mode';
export async function GET(request: Request) {
  const url = new URL(request.url);
  const redirect = (path: string) => {
    const response = NextResponse.redirect(new URL(path, url.origin));
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('Referrer-Policy', 'no-referrer');
    return response;
  };
  const code = url.searchParams.get('code');
  const hash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  const recoveryRequested =
    type === 'recovery' || url.searchParams.get('next') === '/reset-password';
  const failure = recoveryRequested
    ? '/reset-password?notice=invalid-link'
    : '/verify-email?notice=invalid-link';
  if (frontendPreview()) return redirect(recoveryRequested ? '/reset-password' : '/verify-email');
  if (!authConfigured())
    return redirect(recoveryRequested ? '/reset-password?notice=setup' : '/login?notice=setup');
  if (recoveryRequested && !accountFlowsConfigured())
    return redirect('/reset-password?notice=setup');
  try {
    await clearAuthFlow('password-reset');
    if (
      (!code && !hash) ||
      (code?.length ?? 0) > 2048 ||
      (hash?.length ?? 0) > 2048 ||
      (code && hash)
    )
      return redirect(failure);
    const auth = await serverAuth({ rememberMe: false });
    let recovery = false;
    let session: Session | null | undefined;
    // PASSWORD_RECOVERY is emitted from the server-issued PKCE verifier, never the query string.
    const {
      data: { subscription },
    } = auth.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') recovery = true;
    });
    try {
      if (code) {
        const result = await auth.auth.exchangeCodeForSession(code);
        if (result.error) return redirect(failure);
        session = result.data.session;
      } else if (
        hash &&
        type &&
        ['signup', 'recovery', 'invite', 'email', 'email_change'].includes(type)
      ) {
        const result = await auth.auth.verifyOtp({ token_hash: hash, type: type as EmailOtpType });
        if (result.error) return redirect(failure);
        session = result.data.session;
        // Successful recovery OTP verification independently confirms the link's purpose.
        recovery = type === 'recovery';
      }
    } finally {
      subscription.unsubscribe();
    }
    if (!session) return redirect(failure);
    const {
      data: { user },
      error,
    } = await auth.auth.getUser();
    if (error || !user?.email_confirmed_at || user.id !== session.user.id) {
      await auth.auth.signOut({ scope: 'local' });
      return redirect(failure);
    }
    if (recovery) {
      if (!accountFlowsConfigured()) {
        await auth.auth.signOut({ scope: 'local' });
        return redirect('/reset-password?notice=setup');
      }
      await writeAuthFlow({
        kind: 'password-reset',
        userId: user.id,
        tokenHash: tokenFingerprint(session.access_token),
        expiresAt: Math.min(Date.now() + 20 * 60 * 1000, (session.expires_at ?? 0) * 1000),
      });
      return redirect('/reset-password');
    }
    await clearAuthFlow('verification');
    const next = safeNext(url.searchParams.get('next'), '/verify-email');
    return redirect(next.startsWith('/reset-password') ? '/verify-email' : next);
  } catch {
    return redirect(failure);
  }
}

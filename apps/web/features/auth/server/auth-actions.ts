import 'server-only';
import {
  emailSchema,
  registerSchema,
  resetPasswordSchema,
  registrationDetails,
  loginRequestSchema,
} from '@edupilot/validators';
import { serverAuth } from '@/lib/supabase/server';
import {
  accountCallbackOrigin,
  accountFlowsConfigured,
  clearAuthFlow,
  verifiedPasswordReset,
  readAuthFlow,
  writeAuthFlow,
} from '@/lib/auth-flow';
import { AuthOperationError, authRateLimiter } from './auth-rate-limit';

type Result = {
  message: string;
  redirect?: '/dashboard' | '/login' | '/verify-email' | '/register';
  retryAfterSeconds?: number;
};
const verificationMessage =
  'If this address can be registered, check your inbox for a verification link.';

export async function executeAuthAction(action: string, input: unknown): Promise<Result> {
  if (action === 'login') {
    const parsed = loginRequestSchema.safeParse(input);
    if (!parsed.success) throw new AuthOperationError(400, 'Enter a valid email and password.');
    const { email, password, rememberMe = false } = parsed.data;
    const auth = await serverAuth({ rememberMe });
    const { data, error } = await auth.auth.signInWithPassword({ email, password });
    if (error)
      throw new AuthOperationError(
        401,
        'Unable to sign in. Check your details and verify your email.',
      );
    if (!data?.user?.email_confirmed_at || !data.session) {
      await auth.auth.signOut({ scope: 'local' });
      throw new AuthOperationError(401, 'Verify your email address before signing in.');
    }
    await clearAuthFlow('password-reset');
    return { message: 'Signed in.', redirect: '/dashboard' };
  }
  if (action === 'logout') {
    const auth = await serverAuth();
    const { error } = await auth.auth.signOut();
    if (error) throw new AuthOperationError(502, 'Unable to sign out.');
    await clearAuthFlow('password-reset');
    return { message: 'Signed out.' };
  }
  if (
    ![
      'register',
      'resend-verification',
      'clear-verification',
      'forgot-password',
      'clear-recovery',
      'reset-password',
    ].includes(action)
  )
    throw new AuthOperationError(404, 'Unknown authentication action.');
  const site = accountCallbackOrigin();
  if (!accountFlowsConfigured() || !site)
    throw new AuthOperationError(503, 'Account setup and recovery are not configured yet.');
  if (action === 'clear-verification' || action === 'clear-recovery') {
    await clearAuthFlow(action === 'clear-verification' ? 'verification' : 'recovery-request');
    return {
      message:
        action === 'clear-verification'
          ? 'Return to registration to use a different email. Existing accounts keep their original email.'
          : 'You can enter a different email address.',
      redirect: action === 'clear-verification' ? '/register' : undefined,
    };
  }
  if (action === 'register') {
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success)
      throw new AuthOperationError(
        400,
        'Check the required fields, password requirements and agreements.',
      );
    const value = parsed.data;
    const previous = await readAuthFlow('verification');
    if (previous?.kind === 'verification' && previous.email === value.email)
      return {
        message: verificationMessage,
        redirect: '/verify-email',
        retryAfterSeconds: Math.max(0, Math.ceil((previous.availableAt - Date.now()) / 1000)),
      };
    authRateLimiter.reserve('verification', value.email);
    const auth = await serverAuth({ rememberMe: false });
    const { data, error } = await auth.auth.signUp({
      email: value.email,
      password: value.password,
      options: {
        emailRedirectTo: site + '/auth/callback?type=signup',
        data: {
          full_name: [value.firstName, value.middleName, value.lastName].filter(Boolean).join(' '),
          registration: registrationDetails(value),
        },
      },
    });
    if (error)
      throw new AuthOperationError(
        400,
        'Registration could not be completed. Check your details or try signing in.',
      );
    if (data.session) {
      await auth.auth.signOut({ scope: 'local' });
      throw new AuthOperationError(
        503,
        'Email confirmation must be enabled before registration is available.',
      );
    }
    if (!data.user)
      throw new AuthOperationError(
        502,
        'Registration is temporarily unavailable. Please try again.',
      );
    await writeAuthFlow({
      kind: 'verification',
      email: value.email,
      availableAt: Date.now() + 60000,
      expiresAt: Date.now() + 86400000,
    });
    return { message: verificationMessage, redirect: '/verify-email', retryAfterSeconds: 60 };
  }
  if (action === 'resend-verification' || action === 'forgot-password') {
    const parsed = emailSchema.safeParse(input);
    if (!parsed.success) throw new AuthOperationError(400, 'Enter a valid email address.');
    const email = parsed.data.email;
    const kind = action === 'resend-verification' ? 'verification' : 'recovery-request';
    const previous = await readAuthFlow(kind);
    if (
      previous &&
      previous.kind !== 'password-reset' &&
      previous.email.toLowerCase() === email.toLowerCase() &&
      previous.availableAt > Date.now()
    )
      throw new AuthOperationError(
        429,
        'Please wait before requesting another email.',
        Math.ceil((previous.availableAt - Date.now()) / 1000),
      );
    authRateLimiter.reserve(kind === 'verification' ? 'verification' : 'recovery', email);
    const auth = await serverAuth({ rememberMe: false });
    const { error } =
      action === 'resend-verification'
        ? await auth.auth.resend({
            type: 'signup',
            email,
            options: { emailRedirectTo: site + '/auth/callback?type=signup' },
          })
        : await auth.auth.resetPasswordForEmail(email, {
            redirectTo: site + '/auth/callback?type=recovery&next=/reset-password',
          });
    if (error && !['user_not_found', 'email_not_confirmed'].includes(error.code ?? '')) {
      if (error.status === 429)
        throw new AuthOperationError(429, 'Please wait before requesting another email.', 60);
      throw new AuthOperationError(
        503,
        'Email requests are temporarily unavailable. Please try again.',
      );
    }
    await writeAuthFlow({
      kind,
      email,
      availableAt: Date.now() + 60000,
      expiresAt: Date.now() + 86400000,
    });
    return {
      message:
        kind === 'verification'
          ? verificationMessage
          : 'If an account exists for this email, you will receive a reset link.',
      retryAfterSeconds: 60,
    };
  }
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success)
    throw new AuthOperationError(
      400,
      'Use a password that meets all requirements and matches the confirmation.',
    );
  const reset = await verifiedPasswordReset();
  if (!reset)
    throw new AuthOperationError(
      401,
      'Your reset link is invalid or has expired. Request a new one.',
    );
  const auth = await serverAuth({ rememberMe: false });
  authRateLimiter.lockReset(reset.tokenHash, reset.expiresAt);
  try {
    const { data, error } = await auth.auth.updateUser({ password: parsed.data.password });
    if (error || data.user?.id !== reset.userId)
      throw new AuthOperationError(
        400,
        'Unable to update your password. Use a different password or request a new reset link.',
      );
  } catch (error) {
    authRateLimiter.releaseReset(reset.tokenHash);
    throw error;
  }
  await clearAuthFlow('password-reset');
  await clearAuthFlow('recovery-request');
  const { error: logoutError } = await auth.auth.signOut();
  if (logoutError)
    throw new AuthOperationError(
      503,
      'Your password was changed, but sign-out could not be completed. Please sign out before continuing.',
    );
  return { message: 'Password updated.', redirect: '/login' };
}

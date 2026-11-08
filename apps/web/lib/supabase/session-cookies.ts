import type { CookieOptions } from '@supabase/ssr';

export const SESSION_PREFERENCE_COOKIE = 'edupilot-session-mode';
export const REMEMBER_SECONDS = 30 * 24 * 60 * 60;
type CookieWrite = { name: string; value: string; options: CookieOptions };

/** Supabase supplies persistent defaults even on refresh. Enforce our policy at every write. */
export function sessionCookieOptions(
  options: CookieOptions,
  value: string,
  rememberMe: boolean,
): CookieOptions {
  const secured: CookieOptions = {
    ...options,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  };
  // Preserve removal of revoked sessions and obsolete token chunks.
  if (value === '' || options.maxAge === 0) return { ...secured, maxAge: 0 };
  delete secured.expires;
  delete secured.maxAge;
  if (rememberMe) secured.maxAge = REMEMBER_SECONDS;
  return secured;
}

export function writeSessionCookies(
  values: CookieWrite[],
  rememberMe: boolean,
  write: (name: string, value: string, options: CookieOptions) => void,
) {
  for (const { name, value, options } of values)
    write(name, value, sessionCookieOptions(options, value, rememberMe));
  if (values.length) {
    const value = values.some((cookie) => cookie.value !== '' && cookie.options.maxAge !== 0)
      ? rememberMe
        ? 'persistent'
        : 'session'
      : '';
    write(SESSION_PREFERENCE_COOKIE, value, sessionCookieOptions({}, value, rememberMe));
  }
}

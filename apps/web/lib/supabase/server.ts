import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { SESSION_PREFERENCE_COOKIE, writeSessionCookies } from './session-cookies';
import { frontendPreview } from '../app-mode';
export function authConfigured() {
  return (
    !frontendPreview() &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}
export async function serverAuth(preference?: { rememberMe: boolean }) {
  if (!authConfigured()) throw new Error('Authentication is not configured.');
  const store = await cookies();
  const rememberMe =
    preference?.rememberMe ?? store.get(SESSION_PREFERENCE_COOKIE)?.value === 'persistent';
  return createServerClient(
    process.env.SUPABASE_SERVER_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
      },
      cookies: {
        getAll: () => store.getAll(),
        setAll: (values) => {
          try {
            writeSessionCookies(values, rememberMe, (name, value, options) =>
              store.set(name, value, options),
            );
          } catch (error) {
            if (preference) throw error;
            /* Server components refresh sessions through proxy.ts. */
          }
        },
      },
    },
  );
}

import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
export function authConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
export async function serverAuth() {
  if (!authConfigured()) throw new Error('Authentication is not configured.');
  const store = await cookies();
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
            for (const { name, value, options } of values) store.set(name, value, options);
          } catch {
            /* Server components refresh sessions through proxy.ts. */
          }
        },
      },
    },
  );
}

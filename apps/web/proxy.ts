import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_PREFERENCE_COOKIE, writeSessionCookies } from '@/lib/supabase/session-cookies';
import { frontendPreview } from '@/lib/app-mode';
const paths = [
  '/dashboard',
  '/onboarding',
  '/profile',
  '/edututor',
  '/mentor',
  '/academy',
  '/portfolio',
  '/settings',
  '/modules',
];
export async function proxy(request: NextRequest) {
  if (frontendPreview()) return NextResponse.next();
  const protectedRoute = paths.some(
    (p) => request.nextUrl.pathname === p || request.nextUrl.pathname.startsWith(p + '/'),
  );
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
    return protectedRoute
      ? NextResponse.redirect(new URL('/login?notice=setup', request.url))
      : NextResponse.next();
  let response = NextResponse.next({ request });
  const rememberMe = request.cookies.get(SESSION_PREFERENCE_COOKIE)?.value === 'persistent';
  const auth = createServerClient(
    process.env.SUPABASE_SERVER_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookieOptions: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
      },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (values) => {
          writeSessionCookies(values, rememberMe, (name, value) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          writeSessionCookies(values, rememberMe, (name, value, options) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );
  const {
    data: { user },
  } = await auth.auth.getUser();
  if (protectedRoute && !user?.email_confirmed_at) {
    const redirect = NextResponse.redirect(new URL(user ? '/verify-email' : '/login', request.url));
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  if (request.nextUrl.pathname === '/login' && user?.email_confirmed_at) {
    const redirect = NextResponse.redirect(new URL('/dashboard', request.url));
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  return response;
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|api/|auth/).*)'] };

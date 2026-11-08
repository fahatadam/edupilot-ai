import { apiFailure } from '@/lib/http-response';
import { readJsonBody, RequestBodyError } from '@/lib/request-body';
import { serverAuth, authConfigured } from '@/lib/supabase/server';
import { sameOrigin } from '@/lib/security';
import { frontendPreview } from '@/lib/app-mode';
const allowed =
  /^v1\/(students\/me(?:\/onboarding|\/dashboard)?|catalogue|academy\/courses(?:\/[0-9a-f-]+\/enroll)?|portfolio(?:\/[0-9a-f-]+)?|ai\/(messages|conversations(?:\/[0-9a-f-]+\/messages)?))$/;
async function forward(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const requestId = crypto.randomUUID();
  const fail = (status: number, code: string, message: string) =>
    apiFailure(status, code, message, requestId);
  if (request.method !== 'GET' && !sameOrigin(request))
    return fail(403, 'FORBIDDEN', 'Request origin is not permitted.');
  if (frontendPreview())
    return fail(
      503,
      'FRONTEND_PREVIEW',
      'Backend services are disconnected in the frontend preview.',
    );
  const path = (await params).path.join('/');
  if (!allowed.test(path)) return fail(404, 'NOT_FOUND', 'Endpoint not found.');
  if (!authConfigured())
    return fail(503, 'AUTH_NOT_CONFIGURED', 'Authentication is not configured.');
  try {
    const auth = await serverAuth();
    const {
      data: { user },
    } = await auth.auth.getUser();
    if (!user) return fail(401, 'UNAUTHORIZED', 'Sign in to continue.');
    if (!user.email_confirmed_at)
      return fail(403, 'EMAIL_NOT_VERIFIED', 'Verify your email address before continuing.');
    const {
      data: { session },
    } = await auth.auth.getSession();
    if (!session) return fail(401, 'UNAUTHORIZED', 'Your session expired.');
    const body =
      request.method === 'GET' || !request.body
        ? undefined
        : JSON.stringify(await readJsonBody(request));
    const upstream = await fetch(
      (process.env.API_INTERNAL_URL ?? 'http://localhost:4000') +
        '/' +
        path +
        new URL(request.url).search,
      {
        method: request.method,
        body,
        headers: {
          Authorization: 'Bearer ' + session.access_token,
          'Content-Type': 'application/json',
          'X-Request-Id': requestId,
        },
        signal: AbortSignal.timeout(65000),
        cache: 'no-store',
      },
    );
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'X-Request-Id': requestId,
      },
    });
  } catch (error) {
    if (error instanceof RequestBodyError)
      return fail(
        error.status,
        error.status === 413 ? 'PAYLOAD_TOO_LARGE' : 'INVALID_INPUT',
        error.message,
      );
    return fail(
      502,
      'BACKEND_UNAVAILABLE',
      'EduPilot is temporarily unavailable. Please try again.',
    );
  }
}
export { forward as GET, forward as POST, forward as PATCH, forward as DELETE };

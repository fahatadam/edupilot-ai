import { NextResponse } from 'next/server';
import { readJsonBody, RequestBodyError } from '@/lib/request-body';
import { authConfigured } from '@/lib/supabase/server';
import { sameOrigin } from '@/lib/security';
import { apiFailure } from '@/lib/http-response';
import { executeAuthAction } from '@/features/auth/server/auth-actions';
import { AuthOperationError } from '@/features/auth/server/auth-rate-limit';
import { frontendPreview } from '@/lib/app-mode';

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  try {
    if (!sameOrigin(request)) throw new AuthOperationError(403, 'Request origin is not permitted.');
    if (frontendPreview())
      return apiFailure(
        503,
        'FRONTEND_PREVIEW',
        'Account services are disconnected in the frontend preview.',
        crypto.randomUUID(),
      );
    if (!authConfigured())
      throw new AuthOperationError(503, 'Authentication is not configured yet.');
    const input = await readJsonBody(request);
    const result = await executeAuthAction((await params).action, input);
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'no-store', 'X-Request-Id': crypto.randomUUID() },
    });
  } catch (error) {
    const status =
      error instanceof RequestBodyError || error instanceof AuthOperationError ? error.status : 503;
    const message =
      error instanceof RequestBodyError || error instanceof AuthOperationError
        ? error.message
        : 'Account access is temporarily unavailable. Please try again.';
    const codes: Record<number, string> = {
      400: 'INVALID_INPUT',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      413: 'PAYLOAD_TOO_LARGE',
      429: 'RATE_LIMITED',
      502: 'AUTH_UNAVAILABLE',
      503: 'SERVICE_UNAVAILABLE',
    };
    const response = apiFailure(
      status,
      codes[status] ?? 'REQUEST_FAILED',
      message,
      crypto.randomUUID(),
    );
    if (error instanceof AuthOperationError && error.retryAfterSeconds)
      response.headers.set('Retry-After', String(error.retryAfterSeconds));
    return response;
  }
}

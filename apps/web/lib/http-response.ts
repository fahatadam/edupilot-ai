import { NextResponse } from 'next/server';

export function apiFailure(
  status: number,
  code: string,
  message: string,
  requestId = crypto.randomUUID(),
) {
  return NextResponse.json(
    { error: { code, message, requestId } },
    {
      status,
      headers: { 'Cache-Control': 'no-store', 'X-Request-Id': requestId },
    },
  );
}

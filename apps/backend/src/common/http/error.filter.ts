import { ArgumentsHost, Catch, HttpException, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import type { AppRequest } from './request';
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp(),
      req = http.getRequest<AppRequest>(),
      res = http.getResponse<Response>();
    const parserStatus =
      error && typeof error === 'object' && 'status' in error ? error.status : undefined;
    const status =
      error instanceof HttpException
        ? error.getStatus()
        : parserStatus === 400 || parserStatus === 413
          ? parserStatus
          : 500;
    const raw = error instanceof HttpException ? error.getResponse() : null;
    const detail = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const codes: Record<number, string> = {
      400: 'INVALID_INPUT',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
      413: 'PAYLOAD_TOO_LARGE',
      429: 'RATE_LIMITED',
      502: 'UPSTREAM_ERROR',
      503: 'SERVICE_UNAVAILABLE',
      504: 'UPSTREAM_TIMEOUT',
    };
    const message =
      status === 500
        ? 'An unexpected error occurred.'
        : status === 413
          ? 'Request is too large.'
          : typeof detail.message === 'string'
            ? detail.message
            : typeof raw === 'string'
              ? raw
              : status === 400
                ? 'Check your request fields.'
                : 'The request could not be completed.';
    res.status(status).json({
      error: {
        code: typeof detail.code === 'string' ? detail.code : (codes[status] ?? 'REQUEST_FAILED'),
        message,
        requestId: req.requestId ?? 'unavailable',
      },
    });
  }
}

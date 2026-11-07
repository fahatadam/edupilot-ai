import { Injectable, type LoggerService } from '@nestjs/common';
import pino from 'pino';
@Injectable()
export class AppLogger implements LoggerService {
  private logger = pino({
    level: process.env.LOG_LEVEL ?? 'info',
    redact: [
      'authorization',
      'cookie',
      'password',
      'message',
      'prompt',
      'content',
      'token',
      'secret',
    ],
  });
  log(value: unknown) {
    this.logger.info({ event: typeof value === 'string' ? value : 'application_event' });
  }
  error(value: unknown) {
    this.logger.error({ event: typeof value === 'string' ? value : 'application_error' });
  }
  warn(value: unknown) {
    this.logger.warn({ event: typeof value === 'string' ? value : 'application_warning' });
  }
  debug(value: unknown) {
    this.logger.debug({ event: typeof value === 'string' ? value : 'application_debug' });
  }
  request(data: { requestId: string; method: string; status: number; durationMs: number }) {
    this.logger.info({ event: 'http_request', ...data });
  }
}

import { ValidationPipe, VersioningType, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { json, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import helmet from 'helmet';
import { ApiExceptionFilter } from './common/http/error.filter';
import { AppLogger } from './common/logging/logger';
import type { AppRequest } from './common/http/request';

export function configureApplication(app: INestApplication) {
  const config = app.get(ConfigService),
    logger = app.get(AppLogger);
  app.use((req: AppRequest, res: Response, next: NextFunction) => {
    const incoming = req.header('X-Request-Id');
    req.requestId = z.uuid().safeParse(incoming).success ? incoming! : randomUUID();
    res.setHeader('X-Request-Id', req.requestId);
    const started = Date.now();
    res.on('finish', () =>
      logger.request({
        requestId: req.requestId,
        method: req.method,
        status: res.statusCode,
        durationMs: Date.now() - started,
      }),
    );
    next();
  });
  app.use(helmet());
  app.use(json({ limit: 40000 }));
  app.enableCors({
    origin: config.get<string>('WEB_ORIGIN'),
    credentials: false,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  });
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();
}

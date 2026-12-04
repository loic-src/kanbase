import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import type { Express } from 'express';
import { Env } from './config/env.js';

/**
 * Global app configuration, shared by main.ts and the e2e tests so that
 * tests exercise the same pipes, middlewares and CORS rules as production.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService<Env, true>);

  // One proxy in front of the API (Railway's edge): req.ip is the client IP
  // it reports in X-Forwarded-For. Used by the login rate limit.
  (app.getHttpAdapter().getInstance() as Express).set('trust proxy', 1);

  app.use(cookieParser());

  app.enableCors({
    origin: config.get('CORS_ORIGIN', { infer: true }),
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}

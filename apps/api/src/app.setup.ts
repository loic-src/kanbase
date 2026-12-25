import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DESCRIPTION_MAX, RICH_TEXT_JSON_MAX } from '@kanbase/shared';
import cookieParser from 'cookie-parser';
import type { Express } from 'express';
import { GoneFilter } from './common/gone.filter.js';
import { relayedClientIp } from './common/relayed-client-ip.middleware.js';
import { Env } from './config/env.js';

/**
 * Global app configuration, shared by main.ts and the e2e tests so that
 * tests exercise the same pipes, middlewares and CORS rules as production.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService<Env, true>);

  // One proxy in front of the API (Railway's edge): req.ip is the address
  // it reports in X-Forwarded-For. Never more: anything further could be
  // forged by a client (the web app's relay vouches with a secret instead).
  (app.getHttpAdapter().getInstance() as Express).set('trust proxy', 1);

  // Behind the web app's relay, the client IP it vouches for (secret).
  app.use(relayedClientIp(config.get('RELAY_SECRET', { infer: true })));

  // Room for the longest description (Express stops at 100 kB): its text is
  // counted in characters, up to 3 bytes each.
  (app as NestExpressApplication).useBodyParser('json', {
    limit: RICH_TEXT_JSON_MAX + 3 * DESCRIPTION_MAX,
  });

  app.use(cookieParser());

  app.enableCors({
    origin: config.get('CORS_ORIGIN', { infer: true }),
    credentials: true,
  });

  app.useGlobalFilters(new GoneFilter(app.getHttpAdapter()));

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}

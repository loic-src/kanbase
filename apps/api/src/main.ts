import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { apiDocument } from './api-docs.js';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { Env } from './config/env.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);

  // The page sends its requests next to its own address: no final slash.
  app.use('/docs', (req: Request, res: Response, next: NextFunction) =>
    req.originalUrl === '/docs/' ? res.redirect('/docs') : next(),
  );
  SwaggerModule.setup('docs', app, () => apiDocument(app));

  const config = app.get(ConfigService<Env, true>);
  await app.listen(config.get('PORT', { infer: true }));
}
await bootstrap();

import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Env } from '../config/env.js';
import { createMailer, Mailer } from './mailer.js';

@Module({
  providers: [
    {
      provide: Mailer,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        createMailer({
          NODE_ENV: config.get('NODE_ENV', { infer: true }),
          RESEND_API_KEY: config.get('RESEND_API_KEY', { infer: true }),
          RESEND_API_URL: config.get('RESEND_API_URL', { infer: true }),
          EMAIL_FROM: config.get('EMAIL_FROM', { infer: true }),
        }),
    },
  ],
  exports: [Mailer],
})
export class MailModule {}

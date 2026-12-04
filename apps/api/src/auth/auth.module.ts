import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { Env } from '../config/env.js';
import { SESSION_TTL_SECONDS } from './auth.constants.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import {
  LOGIN_ATTEMPTS_LIMIT,
  LOGIN_ATTEMPTS_WINDOW_MS,
} from './login-throttler.guard.js';

@Module({
  imports: [
    // Only applied where LoginThrottlerGuard is used (POST /auth/login).
    ThrottlerModule.forRoot([
      { ttl: LOGIN_ATTEMPTS_WINDOW_MS, limit: LOGIN_ATTEMPTS_LIMIT },
    ]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: { expiresIn: SESSION_TTL_SECONDS },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AuthModule {}

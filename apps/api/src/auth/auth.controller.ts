import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import { Env } from '../config/env.js';
import type { User } from '../generated/prisma/client.js';
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from './auth.constants.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './current-user.decorator.js';
import { CredentialsDto, RegisterDto } from './dto/credentials.dto.js';
import { UserResponseDto } from './dto/user-response.dto.js';
import { LoginAttempts } from './login-attempts.js';
import { Public } from './public.decorator.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  private readonly cookieOptions: CookieOptions;

  constructor(
    private readonly auth: AuthService,
    private readonly attempts: LoginAttempts,
    config: ConfigService<Env, true>,
  ) {
    this.cookieOptions = {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.get('NODE_ENV', { infer: true }) === 'production',
      path: '/',
    };
  }

  @Public()
  @Post('register')
  @ApiCreatedResponse({ type: UserResponseDto })
  @ApiConflictResponse({ description: 'Email already registered' })
  async register(
    @Body() body: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UserResponseDto> {
    const user = await this.auth.register(body);
    await this.startSession(user, res);
    return UserResponseDto.from(user);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: UserResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid email or password' })
  @ApiTooManyRequestsResponse({
    description:
      'Too many failed sign-ins for this email from this IP (see Retry-After)',
  })
  async login(
    @Body() body: CredentialsDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UserResponseDto> {
    // The client IP the web app's relay vouches for, else the one seen.
    const key = `${req.relayedClientIp ?? req.ip}:${body.email}`;
    const wait = this.attempts.retryAfter(key);
    if (wait !== null) {
      res.setHeader('Retry-After', String(wait));
      throw new HttpException(
        'Too many failed sign-ins: try again later',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    let user: User;
    try {
      user = await this.auth.login(body);
    } catch (error) {
      if (error instanceof UnauthorizedException) this.attempts.failed(key);
      throw error;
    }
    this.attempts.succeeded(key);
    await this.startSession(user, res);
    return UserResponseDto.from(user);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiNoContentResponse()
  logout(@Res({ passthrough: true }) res: Response): void {
    res.clearCookie(SESSION_COOKIE, this.cookieOptions);
  }

  @Get('me')
  @ApiCookieAuth()
  @ApiOkResponse({ type: UserResponseDto })
  me(@CurrentUser() user: User): UserResponseDto {
    return UserResponseDto.from(user);
  }

  private async startSession(user: User, res: Response): Promise<void> {
    res.cookie(SESSION_COOKIE, await this.auth.signSession(user), {
      ...this.cookieOptions,
      maxAge: SESSION_TTL_SECONDS * 1000,
    });
  }
}

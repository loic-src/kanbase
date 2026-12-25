import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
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
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import { clientIp } from '../common/client-ip.js';
import { requestLocale } from '../common/request-locale.js';
import { refuseTooMany } from '../common/too-many-requests.js';
import { Env } from '../config/env.js';
import type { User } from '../generated/prisma/client.js';
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from './auth.constants.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './current-user.decorator.js';
import {
  ChangeEmailDto,
  ChangePasswordDto,
  UpdateProfileDto,
} from './dto/account.dto.js';
import { CredentialsDto, RegisterDto } from './dto/credentials.dto.js';
import { UserResponseDto } from './dto/user-response.dto.js';
import { EmailConfirmationService } from './email-confirmation.service.js';
import { attemptKey, LoginAttempts } from './login-attempts.js';
import { PasswordResetService } from './password-reset.service.js';
import { Public } from './public.decorator.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  private readonly cookieOptions: CookieOptions;

  constructor(
    private readonly auth: AuthService,
    private readonly attempts: LoginAttempts,
    private readonly confirmation: EmailConfirmationService,
    private readonly passwordReset: PasswordResetService,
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
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UserResponseDto> {
    const user = await this.auth.register(body);
    await this.startSession(user, res);
    // Not awaited: signing up must not wait for the email, nor fail with it.
    void this.confirmation.welcome(user, requestLocale(req), clientIp(req));
    return this.answer(user);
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
    const user = await this.limited(req, res, body.email, () =>
      this.auth.login(body),
    );
    await this.startSession(user, res);
    return this.answer(user);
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
  me(@CurrentUser() user: User): Promise<UserResponseDto> {
    return this.answer(user);
  }

  @Patch('me')
  @ApiCookieAuth()
  @ApiOkResponse({ type: UserResponseDto })
  async updateProfile(
    @CurrentUser() user: User,
    @Body() body: UpdateProfileDto,
  ): Promise<UserResponseDto> {
    return this.answer(await this.auth.updateProfile(user, body));
  }

  @Patch('email')
  @ApiCookieAuth()
  @ApiOkResponse({
    type: UserResponseDto,
    description:
      'The new email waits in pendingEmail until confirmed, or replaces at once an email never confirmed',
  })
  @ApiForbiddenResponse({ description: 'Wrong current password' })
  @ApiConflictResponse({ description: 'Email already registered' })
  @ApiTooManyRequestsResponse({
    description:
      'Too many wrong passwords, sign-ins included, or too many links asked for',
  })
  @ApiServiceUnavailableResponse({ description: 'The email could not be sent' })
  async changeEmail(
    @CurrentUser() user: User,
    @Body() body: ChangeEmailDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UserResponseDto> {
    // The password first: without it, nothing tells whether an email is used.
    await this.limited(req, res, user.email, () =>
      this.auth.checkPassword(user, body.currentPassword),
    );
    const locale = requestLocale(req);
    if (body.email === user.email) return this.answer(user);
    const { user: current, replaced } = await this.auth.replaceEmail(
      user,
      body.email,
    );
    if (replaced) {
      void this.confirmation.addressChanged(current, locale);
      return this.answer(current);
    }
    const wait = await this.confirmation.askForChange(
      current,
      body.email,
      locale,
    );
    if (wait !== null) refuseTooMany(res, wait);
    return this.answer(current);
  }

  @Patch('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiNoContentResponse({
    description: 'Changed; every other session is signed out',
  })
  @ApiForbiddenResponse({ description: 'Wrong current password' })
  @ApiTooManyRequestsResponse({
    description: 'Too many wrong passwords, sign-ins included',
  })
  async changePassword(
    @CurrentUser() user: User,
    @Body() body: ChangePasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.limited(req, res, user.email, () =>
      this.auth.checkPassword(user, body.currentPassword),
    );
    const updated = await this.auth.changePassword(user, body.newPassword);
    this.passwordReset.countAfresh(updated.email);
    await this.startSession(updated, res);
  }

  /**
   * Runs a password check unless this email has failed too often from this
   * IP. One count for signing in and for the account's changes: an open
   * session gives no extra guesses.
   */
  private async limited<T>(
    req: Request,
    res: Response,
    email: string,
    attempt: () => Promise<T>,
  ): Promise<T> {
    const key = attemptKey(req, email);
    const wait = this.attempts.begin(key);
    if (wait !== null)
      refuseTooMany(res, wait, 'Too many wrong passwords: try again later');
    let result: T;
    try {
      result = await attempt();
    } catch (error) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof ForbiddenException
      )
        this.attempts.failed(key);
      throw error;
    } finally {
      this.attempts.end(key);
    }
    this.attempts.succeeded(key);
    return result;
  }

  private async answer(user: User): Promise<UserResponseDto> {
    return UserResponseDto.from(
      user,
      await this.confirmation.pendingEmail(user),
    );
  }

  private async startSession(user: User, res: Response): Promise<void> {
    res.cookie(SESSION_COOKIE, await this.auth.signSession(user), {
      ...this.cookieOptions,
      maxAge: SESSION_TTL_SECONDS * 1000,
    });
  }
}

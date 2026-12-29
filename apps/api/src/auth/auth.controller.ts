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
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import {
  ApiEmailLanguage,
  ApiErrors,
  ApiSession,
} from '../common/api-docs.decorator.js';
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
  @ApiOperation({
    summary: 'Create an account',
    description:
      'And sign in: the answer sets the session cookie. A welcome email with a link to confirm the address follows; if it cannot be sent, the account is created all the same.',
  })
  @ApiEmailLanguage()
  @ApiCreatedResponse({
    type: UserResponseDto,
    description: 'The account created.',
  })
  @ApiErrors({
    400: 'A field of the body is not valid.',
    409: 'The address already has an account.',
  })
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
  @ApiOperation({
    summary: 'Sign in',
    description: 'The answer sets the session cookie, valid for 7 days.',
  })
  @ApiOkResponse({ type: UserResponseDto, description: 'The user signed in.' })
  @ApiErrors({
    400: 'A field of the body is not valid.',
    401: 'Wrong email or password: the answer does not say which.',
    429: '5 failed attempts in 15 minutes for this email from this IP address.',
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
  @ApiSession()
  @ApiOperation({
    summary: 'Sign out',
    description: 'Clears the session cookie of this device.',
  })
  @ApiNoContentResponse({ description: 'Signed out.' })
  logout(@Res({ passthrough: true }) res: Response): void {
    res.clearCookie(SESSION_COOKIE, this.cookieOptions);
  }

  @Get('me')
  @ApiSession()
  @ApiOperation({ summary: 'Read the account of the user' })
  @ApiOkResponse({ type: UserResponseDto, description: 'The user signed in.' })
  me(@CurrentUser() user: User): Promise<UserResponseDto> {
    return this.answer(user);
  }

  @Patch('me')
  @ApiSession()
  @ApiOperation({
    summary: 'Change one’s name',
    description: 'Both the first and the last name are required.',
  })
  @ApiOkResponse({
    type: UserResponseDto,
    description: 'The account as changed.',
  })
  @ApiErrors({ 400: 'A field of the body is not valid.' })
  async updateProfile(
    @CurrentUser() user: User,
    @Body() body: UpdateProfileDto,
  ): Promise<UserResponseDto> {
    return this.answer(await this.auth.updateProfile(user, body));
  }

  @Patch('email')
  @ApiSession()
  @ApiOperation({
    summary: 'Change one’s email address',
    description:
      'A link is sent to the new address, which waits in pendingEmail until it is opened; the current address is told of the request. An address that was never confirmed is replaced at once.',
  })
  @ApiEmailLanguage()
  @ApiOkResponse({
    type: UserResponseDto,
    description:
      'The account, with the new address in email or in pendingEmail.',
  })
  @ApiErrors({
    400: 'A field of the body is not valid.',
    403: 'Wrong current password.',
    409: 'The new address already has an account.',
    429: '5 wrong passwords in 15 minutes, failed sign-ins included, or more than 3 links asked for in an hour.',
    503: 'The email could not be sent, or emails are not set up: nothing changes.',
  })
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
  @ApiSession()
  @ApiOperation({
    summary: 'Change one’s password',
    description:
      'Signs out every other device; this one gets a new session cookie. Cancels a change of email under way and any link to reset the password.',
  })
  @ApiNoContentResponse({ description: 'Changed.' })
  @ApiErrors({
    400: 'A field of the body is not valid.',
    403: 'Wrong current password.',
    429: '5 wrong passwords in 15 minutes, failed sign-ins included.',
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

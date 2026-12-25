import {
  Body,
  Controller,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  Req,
  Res,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { DEFAULT_LOCALE } from '@kanbase/shared';
import type { Request, Response } from 'express';
import { clientIp } from '../common/client-ip.js';
import {
  ForgotPasswordDto,
  ResetPasswordDto,
} from './dto/password-reset.dto.js';
import { attemptKey, LoginAttempts } from './login-attempts.js';
import { PasswordResetService } from './password-reset.service.js';
import { Public } from './public.decorator.js';
import { RequestLimit } from './request-limit.js';

const REQUESTS_PER_HOUR = 10;

@ApiTags('Auth')
@Controller('auth')
export class PasswordResetController {
  private readonly perIp = new RequestLimit(REQUESTS_PER_HOUR, 60 * 60 * 1000);

  constructor(
    private readonly passwordReset: PasswordResetService,
    private readonly attempts: LoginAttempts,
  ) {}

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({
    description: 'Same answer whether or not the email has an account',
  })
  @ApiTooManyRequestsResponse({
    description: 'Too many requests from this IP (see Retry-After)',
  })
  @ApiServiceUnavailableResponse({ description: 'Emails are not set up' })
  forgotPassword(
    @Body() { email, locale = DEFAULT_LOCALE }: ForgotPasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): void {
    if (!this.passwordReset.available)
      throw new ServiceUnavailableException('Emails are not set up');
    const wait = this.perIp.take(clientIp(req));
    if (wait !== null) {
      res.setHeader('Retry-After', String(wait));
      throw new HttpException(
        'Too many requests: try again later',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    // Not awaited: how long it takes would tell whether the account exists.
    void this.passwordReset.sendLink(email, locale);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @ApiBadRequestResponse({
    description: 'Link expired, replaced or already used',
  })
  async resetPassword(
    @Body() { token, password }: ResetPasswordDto,
    @Req() req: Request,
  ): Promise<void> {
    const user = await this.passwordReset.reset(token, password);
    // Failed sign-ins are often what led here: they must not block the next.
    this.attempts.succeeded(attemptKey(req, user.email));
  }
}

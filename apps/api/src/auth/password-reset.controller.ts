import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { DEFAULT_LOCALE } from '@kanbase/shared';
import type { Request, Response } from 'express';
import { ApiErrors } from '../common/api-docs.decorator.js';
import { clientIp } from '../common/client-ip.js';
import { refuseTooMany } from '../common/too-many-requests.js';
import {
  ForgotPasswordDto,
  ResetPasswordDto,
} from './dto/password-reset.dto.js';
import { LoginAttempts } from './login-attempts.js';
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
  @ApiOperation({
    summary: 'Ask for a link to choose a new password',
    description:
      'Emailed if the address has an account, and valid for 1 hour; it replaces the previous one. At most 3 emails an hour per address: past that, none is sent, and the answer stays the same.',
  })
  @ApiAcceptedResponse({
    description:
      'Received. The answer does not say whether the address has an account.',
  })
  @ApiErrors({
    400: 'A field of the body is not valid.',
    429: 'More than 10 requests in an hour from this IP address.',
    503: 'Emails are not set up.',
  })
  forgotPassword(
    @Body() { email, locale = DEFAULT_LOCALE }: ForgotPasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): void {
    if (!this.passwordReset.available)
      throw new ServiceUnavailableException('Emails are not set up');
    const wait = this.perIp.take(clientIp(req));
    if (wait !== null) refuseTooMany(res, wait);
    // Not awaited: how long it takes would tell whether the account exists.
    void this.passwordReset.sendLink(email, locale);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Choose a new password by the link',
    description:
      'The link works once. Every device is signed out, and this one is not signed in. It also confirms the address, since the link was read there, and cancels a change of email under way.',
  })
  @ApiNoContentResponse({
    description: 'Changed: sign in with the new password.',
  })
  @ApiErrors({
    400: 'A field of the body is not valid, or the link has expired, was replaced or was already used.',
  })
  async resetPassword(
    @Body() { token, password }: ResetPasswordDto,
  ): Promise<void> {
    const user = await this.passwordReset.reset(token, password);
    // Failed sign-ins are often what led here: they must not block the next,
    // here or on the device where they failed.
    this.attempts.forgetEmail(user.email);
  }
}

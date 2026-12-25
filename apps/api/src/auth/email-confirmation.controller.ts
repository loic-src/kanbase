import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { requestLocale } from '../common/request-locale.js';
import { refuseTooMany } from '../common/too-many-requests.js';
import type { User } from '../generated/prisma/client.js';
import { CurrentUser } from './current-user.decorator.js';
import {
  ConfirmedEmailDto,
  ConfirmEmailDto,
} from './dto/email-confirmation.dto.js';
import { EmailConfirmationService } from './email-confirmation.service.js';
import { Public } from './public.decorator.js';

@ApiTags('Auth')
@Controller('auth/email')
export class EmailConfirmationController {
  constructor(private readonly confirmation: EmailConfirmationService) {}

  /** Public: the link is often opened on another device. */
  @Public()
  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ConfirmedEmailDto })
  @ApiBadRequestResponse({ description: 'Link expired or replaced' })
  async confirm(
    @Body() { token }: ConfirmEmailDto,
  ): Promise<ConfirmedEmailDto> {
    return { email: await this.confirmation.confirm(token) };
  }

  @Post('confirmation')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiNoContentResponse({
    description:
      'A new link is sent, to the pending email if any, unless nothing is left to confirm',
  })
  @ApiConflictResponse({
    description:
      'Another account took the pending email: the change is canceled',
  })
  @ApiTooManyRequestsResponse({
    description: 'Too many links asked for (see Retry-After)',
  })
  @ApiServiceUnavailableResponse({ description: 'The email could not be sent' })
  async sendAgain(
    @CurrentUser() user: User,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const wait = await this.confirmation.sendAgain(user, requestLocale(req));
    if (wait !== null) refuseTooMany(res, wait);
  }

  @Delete('confirmation')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiNoContentResponse({ description: 'No change of email is pending' })
  async cancelChange(@CurrentUser() user: User): Promise<void> {
    await this.confirmation.cancelChange(user);
  }
}

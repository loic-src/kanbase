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
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import {
  ApiEmailLanguage,
  ApiErrors,
  ApiSession,
} from '../common/api-docs.decorator.js';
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
  @ApiOperation({
    summary: 'Confirm an email address by the link',
    description:
      'Signed in or not. If the address was waiting to replace the one of the account, it does now. The link can be opened again until it expires, 24 hours after it was sent.',
  })
  @ApiOkResponse({
    type: ConfirmedEmailDto,
    description: 'The address confirmed.',
  })
  @ApiErrors({
    400: 'The token is not valid, the link has expired or was replaced, or another account took the address meanwhile.',
  })
  async confirm(
    @Body() { token }: ConfirmEmailDto,
  ): Promise<ConfirmedEmailDto> {
    return { email: await this.confirmation.confirm(token) };
  }

  @Post('confirmation')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiSession()
  @ApiOperation({
    summary: 'Send the confirmation link again',
    description:
      'To the address waiting to replace the current one, or else to the current one if it is not confirmed. The previous link stops working.',
  })
  @ApiEmailLanguage()
  @ApiNoContentResponse({
    description: 'Sent, unless there was nothing left to confirm.',
  })
  @ApiErrors({
    409: 'Another account took the address meanwhile: the change is canceled.',
    429: 'More than 3 links asked for in an hour.',
    503: 'The email could not be sent, or emails are not set up.',
  })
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
  @ApiSession()
  @ApiOperation({
    summary: 'Cancel a change of email',
    description:
      'The address in pendingEmail is forgotten, and its link stops working.',
  })
  @ApiNoContentResponse({
    description: 'Canceled, or there was none under way.',
  })
  async cancelChange(@CurrentUser() user: User): Promise<void> {
    await this.confirmation.cancelChange(user);
  }
}

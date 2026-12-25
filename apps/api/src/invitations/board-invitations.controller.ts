import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { requestLocale } from '../common/request-locale.js';
import { refuseTooMany } from '../common/too-many-requests.js';
import type { User } from '../generated/prisma/client.js';
import { BoardInvitationsService } from './board-invitations.service.js';
import { InviteDto } from './dto/invitation.dto.js';

@ApiTags('Board invitations')
@ApiCookieAuth()
@ApiNotFoundResponse()
@ApiForbiddenResponse({
  description: 'Not the owner, or (EMAIL_NOT_CONFIRMED) address not confirmed',
})
@Controller('boards/:id/invitations')
export class BoardInvitationsController {
  constructor(private readonly invitations: BoardInvitationsService) {}

  /** Those not accepted yet, expired ones included. */
  @Get()
  findAll(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.invitations.findAll(user, id);
  }

  /** Emails a link, valid for 7 days, whether or not the address has an account. */
  @Post()
  @ApiConflictResponse({
    description: 'ALREADY_MEMBER, ALREADY_INVITED or BOARD_FULL, in `code`',
  })
  @ApiTooManyRequestsResponse({
    description: 'Too many emails sent today (see Retry-After)',
  })
  @ApiServiceUnavailableResponse({ description: 'The email could not be sent' })
  async invite(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { email }: InviteDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.invitations.invite(
      user,
      id,
      email,
      requestLocale(req),
    );
    return typeof result === 'number' ? refuseTooMany(res, result) : result;
  }

  /** A new link, for 7 more days; the previous one stops working. */
  @Post(':invitationId/resend')
  @HttpCode(HttpStatus.OK)
  @ApiTooManyRequestsResponse({
    description: 'Too many emails sent today (see Retry-After)',
  })
  @ApiServiceUnavailableResponse({
    description: 'The email could not be sent; the previous link still works',
  })
  async resend(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.invitations.resend(
      user,
      id,
      invitationId,
      requestLocale(req),
    );
    return typeof result === 'number' ? refuseTooMany(res, result) : result;
  }

  /** The link stops working. */
  @Delete(':invitationId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  cancel(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
  ) {
    return this.invitations.cancel(user, id, invitationId);
  }
}

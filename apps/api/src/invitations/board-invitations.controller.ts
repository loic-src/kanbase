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
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { CurrentUser } from '../auth/current-user.decorator.js';
import {
  ApiEmailLanguage,
  ApiErrors,
  ApiId,
  ApiSession,
} from '../common/api-docs.decorator.js';
import { requestLocale } from '../common/request-locale.js';
import { refuseTooMany } from '../common/too-many-requests.js';
import type { User } from '../generated/prisma/client.js';
import { BoardInvitationsService } from './board-invitations.service.js';
import { InvitationResponseDto } from './dto/invitation-response.dto.js';
import { InviteDto } from './dto/invitation.dto.js';

@ApiTags('Board invitations')
@ApiSession()
@Controller('boards/:id/invitations')
export class BoardInvitationsController {
  constructor(private readonly invitations: BoardInvitationsService) {}

  @Get()
  @ApiOperation({
    summary: 'List the invitations of a board',
    description:
      'Those not accepted yet, expired ones included. For the owner only.',
  })
  @ApiId('The board.')
  @ApiOkResponse({
    type: [InvitationResponseDto],
    description: 'The invitations, oldest first.',
  })
  @ApiErrors({
    400: 'The id is not a UUID.',
    403: 'The user is not the owner.',
    404: 'No such board, or the user is not on it.',
  })
  findAll(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.invitations.findAll(user, id);
  }

  @Post()
  @ApiOperation({
    summary: 'Invite someone to a board',
    description:
      'Emails them a link, valid for 7 days, to become an editor. The answer is the same whether or not the address has an account. For the owner only, once their own address is confirmed. At most 20 people per board, invitations included.',
  })
  @ApiId('The board.')
  @ApiEmailLanguage()
  @ApiCreatedResponse({
    type: InvitationResponseDto,
    description: 'The invitation sent.',
  })
  @ApiErrors({
    400: 'The id is not a UUID, or a field of the body is not valid.',
    403: 'The user is not the owner, or has not confirmed their address (EMAIL_NOT_CONFIRMED).',
    404: 'No such board, or the user is not on it.',
    409: 'Already on the board (ALREADY_MEMBER), already invited (ALREADY_INVITED), or the board is full (BOARD_FULL).',
    429: 'More than 20 invitation emails in a day, or 10 to this address.',
    503: 'The email could not be sent, or emails are not set up: nobody was invited.',
  })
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

  @Post(':invitationId/resend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send an invitation again',
    description:
      'Emails a new link, valid for 7 more days; the previous one stops working. For the owner only.',
  })
  @ApiId('The board.')
  @ApiId('The invitation.', 'invitationId')
  @ApiEmailLanguage()
  @ApiOkResponse({
    type: InvitationResponseDto,
    description: 'The invitation, with its new expiry.',
  })
  @ApiErrors({
    400: 'An id is not a UUID.',
    403: 'The user is not the owner, or has not confirmed their address (EMAIL_NOT_CONFIRMED).',
    404: 'No such board or invitation, or it was accepted.',
    429: 'More than 20 invitation emails in a day, or 10 to this address.',
    503: 'The email could not be sent, or emails are not set up: the previous link still works.',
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

  @Delete(':invitationId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Cancel an invitation',
    description: 'Its link stops working. For the owner only.',
  })
  @ApiId('The board.')
  @ApiId('The invitation.', 'invitationId')
  @ApiNoContentResponse({ description: 'Canceled.' })
  @ApiErrors({
    400: 'An id is not a UUID.',
    403: 'The user is not the owner.',
    404: 'No such board or invitation, or it was accepted.',
  })
  cancel(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
  ) {
    return this.invitations.cancel(user, id, invitationId);
  }
}

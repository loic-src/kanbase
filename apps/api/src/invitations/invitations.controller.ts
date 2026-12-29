import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { Public } from '../auth/public.decorator.js';
import { ApiErrors, ApiId, ApiSession } from '../common/api-docs.decorator.js';
import type { User } from '../generated/prisma/client.js';
import {
  ReceivedInvitationResponseDto,
  InvitationLinkResponseDto,
  JoinedBoardResponseDto,
} from './dto/invitation-response.dto.js';
import { InvitationTokenDto } from './dto/invitation.dto.js';
import { InvitationsService } from './invitations.service.js';

@ApiTags('Invitations')
@Controller('invitations')
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Get()
  @ApiSession()
  @ApiOperation({
    summary: 'List the invitations received',
    description:
      'Those sent to the address of the user, still valid and not answered. Empty until that address is confirmed.',
  })
  @ApiOkResponse({
    type: [ReceivedInvitationResponseDto],
    description: 'The invitations, latest first.',
  })
  received(@CurrentUser() user: User) {
    return this.invitations.received(user);
  }

  @Public()
  @Post('link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Read what an invitation link is about',
    description:
      'For whoever holds the link, signed in or not. A POST rather than a GET, so that the token is never in a URL. It changes nothing.',
  })
  @ApiOkResponse({
    type: InvitationLinkResponseDto,
    description: 'The board, who invites, and the address invited.',
  })
  @ApiErrors({
    400: 'The token is not valid, or the link has expired or was replaced, canceled or declined.',
  })
  readLink(@Body() { token }: InvitationTokenDto) {
    return this.invitations.readLink(token);
  }

  @Post('link/accept')
  @HttpCode(HttpStatus.OK)
  @ApiSession()
  @ApiOperation({
    summary: 'Accept an invitation by its link',
    description:
      'The user becomes an editor of the board. The link also confirms their address, since it was read there. Accepting again only gives the board.',
  })
  @ApiOkResponse({
    type: JoinedBoardResponseDto,
    description: 'The board joined.',
  })
  @ApiErrors({
    400: 'The token is not valid, or the link has expired or was replaced, canceled or declined.',
    403: 'The link was sent to another address than the account’s (OTHER_ADDRESS).',
  })
  acceptLink(@CurrentUser() user: User, @Body() { token }: InvitationTokenDto) {
    return this.invitations.acceptLink(user, token);
  }

  @Public()
  @Post('link/decline')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Decline an invitation by its link',
    description: 'No account is needed. The invitation is deleted.',
  })
  @ApiNoContentResponse({ description: 'Declined.' })
  @ApiErrors({
    400: 'The token is not valid, or the link has expired or was replaced, canceled or declined.',
  })
  declineLink(@Body() { token }: InvitationTokenDto) {
    return this.invitations.declineLink(token);
  }

  @Post(':id/accept')
  @HttpCode(HttpStatus.OK)
  @ApiSession()
  @ApiOperation({
    summary: 'Accept an invitation received',
    description:
      'The user becomes an editor of the board. For an invitation listed by GET /invitations.',
  })
  @ApiId('The invitation.')
  @ApiOkResponse({
    type: JoinedBoardResponseDto,
    description: 'The board joined.',
  })
  @ApiErrors({
    400: 'The id is not a UUID.',
    404: 'No such invitation for the confirmed address of the user, or it is no longer valid.',
  })
  accept(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.invitations.accept(user, id);
  }

  @Post(':id/decline')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiSession()
  @ApiOperation({
    summary: 'Decline an invitation received',
    description: 'For an invitation listed by GET /invitations. It is deleted.',
  })
  @ApiId('The invitation.')
  @ApiNoContentResponse({ description: 'Declined.' })
  @ApiErrors({
    400: 'The id is not a UUID.',
    404: 'No such invitation for the confirmed address of the user, or it is no longer valid.',
  })
  decline(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.invitations.decline(user, id);
  }
}

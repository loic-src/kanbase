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
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { Public } from '../auth/public.decorator.js';
import type { User } from '../generated/prisma/client.js';
import { InvitationTokenDto } from './dto/invitation.dto.js';
import { InvitationsService } from './invitations.service.js';

const LINK_OVER = 'Link expired, replaced, canceled or declined';

@ApiTags('Invitations')
@Controller('invitations')
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  /** Those sent to the user's address, once confirmed. */
  @Get()
  @ApiCookieAuth()
  received(@CurrentUser() user: User) {
    return this.invitations.received(user);
  }

  /** What the emailed link is about. A POST: its token must not be in a URL. */
  @Public()
  @Post('link')
  @HttpCode(HttpStatus.OK)
  @ApiBadRequestResponse({ description: LINK_OVER })
  readLink(@Body() { token }: InvitationTokenDto) {
    return this.invitations.readLink(token);
  }

  /** Joins the board, and confirms the account's address. */
  @Post('link/accept')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth()
  @ApiBadRequestResponse({ description: LINK_OVER })
  @ApiForbiddenResponse({
    description: 'Sent to another address than the account’s (OTHER_ADDRESS)',
  })
  acceptLink(@CurrentUser() user: User, @Body() { token }: InvitationTokenDto) {
    return this.invitations.acceptLink(user, token);
  }

  /** Public: declining does not take an account. */
  @Public()
  @Post('link/decline')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ description: LINK_OVER })
  declineLink(@Body() { token }: InvitationTokenDto) {
    return this.invitations.declineLink(token);
  }

  @Post(':id/accept')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth()
  @ApiNotFoundResponse()
  accept(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.invitations.accept(user, id);
  }

  @Post(':id/decline')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  decline(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.invitations.decline(user, id);
  }
}

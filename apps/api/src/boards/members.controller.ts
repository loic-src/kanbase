import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { User } from '../generated/prisma/client.js';
import { MembersService } from './members.service.js';

@ApiTags('Board members')
@ApiCookieAuth()
@ApiNotFoundResponse()
@Controller('boards/:id/members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  /** The owner first, then the editors as they joined. */
  @Get()
  findAll(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.members.findAll(user.id, id);
  }

  /** The owner removes an editor; an editor leaves, with their own id. */
  @Delete(':userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @ApiForbiddenResponse({
    description: 'An editor removing someone else, or the owner leaving',
  })
  remove(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) memberId: string,
  ) {
    return this.members.remove(user.id, id, memberId);
  }
}

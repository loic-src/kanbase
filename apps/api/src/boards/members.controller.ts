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
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { ApiErrors, ApiId, ApiSession } from '../common/api-docs.decorator.js';
import type { User } from '../generated/prisma/client.js';
import { BoardMemberResponseDto } from './dto/board-response.dto.js';
import { MembersService } from './members.service.js';

@ApiTags('Board members')
@ApiSession()
@Controller('boards/:id/members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  @ApiOperation({
    summary: 'List the people on a board',
    description:
      'Those who joined. Those invited who have not answered are in the invitations of the board.',
  })
  @ApiId('The board.')
  @ApiOkResponse({
    type: [BoardMemberResponseDto],
    description: 'The owner first, then the editors as they joined.',
  })
  @ApiErrors({
    400: 'The id is not a UUID.',
    404: 'No such board, or the user is not on it.',
  })
  findAll(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.members.findAll(user.id, id);
  }

  @Delete(':userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove an editor, or leave a board',
    description:
      'The owner removes an editor; an editor leaves, with their own id. What they created stays, but cards are no longer assigned to them. Any invitation waiting for their address is deleted.',
  })
  @ApiId('The board.')
  @ApiId('The editor who goes.', 'userId')
  @ApiNoContentResponse({ description: 'No longer on the board.' })
  @ApiErrors({
    400: 'An id is not a UUID.',
    403: 'An editor removing someone else, or the owner leaving.',
    404: 'No such board, the user is not on it, or the person to remove is not.',
  })
  remove(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) memberId: string,
  ) {
    return this.members.remove(user.id, id, memberId);
  }
}

import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseBoolPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { ApiErrors, ApiId, ApiSession } from '../common/api-docs.decorator.js';
import type { User } from '../generated/prisma/client.js';
import { ListResponseDto } from './dto/list-response.dto.js';
import { CreateListDto, UpdateListDto } from './dto/list.dto.js';
import { ListsService } from './lists.service.js';

@ApiTags('Lists')
@ApiSession()
@Controller('lists')
export class ListsController {
  constructor(private readonly lists: ListsService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a list',
    description: 'On a board, after its last list unless a position is given.',
  })
  @ApiCreatedResponse({
    type: ListResponseDto,
    description: 'The list created.',
  })
  @ApiErrors({
    400: 'A field of the body is not valid.',
    404: 'No such board, or the user is not on it.',
  })
  create(@CurrentUser() user: User, @Body() body: CreateListDto) {
    return this.lists.create(user.id, body);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Change a list',
    description:
      'Renames it, moves it, recolors it, or says whether its cards are finished. Send only what changes.',
  })
  @ApiId('The list.')
  @ApiOkResponse({ type: ListResponseDto, description: 'The list as changed.' })
  @ApiErrors({
    400: 'The id is not a UUID, or a field of the body is not valid.',
    404: 'No such list, or the user is not on its board.',
  })
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateListDto,
  ) {
    return this.lists.update(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a list',
    description:
      'With all its cards, archived ones included. It cannot be undone.',
  })
  @ApiId('The list.')
  @ApiQuery({
    name: 'onlyIfEmpty',
    type: Boolean,
    required: false,
    description:
      'true refuses (409) to delete a list that has cards, archived ones included.',
  })
  @ApiNoContentResponse({ description: 'Deleted.' })
  @ApiErrors({
    400: 'The id is not a UUID, or onlyIfEmpty is not a boolean.',
    404: 'No such list, or the user is not on its board.',
    409: 'The list has cards, and onlyIfEmpty was asked for.',
  })
  remove(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('onlyIfEmpty', new ParseBoolPipe({ optional: true }))
    onlyIfEmpty?: boolean,
  ) {
    return this.lists.remove(user.id, id, onlyIfEmpty);
  }
}

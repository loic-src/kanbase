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
  ApiConflictResponse,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { User } from '../generated/prisma/client.js';
import { CreateListDto, UpdateListDto } from './dto/list.dto.js';
import { ListsService } from './lists.service.js';

@ApiTags('Lists')
@ApiCookieAuth()
@ApiNotFoundResponse()
@Controller('lists')
export class ListsController {
  constructor(private readonly lists: ListsService) {}

  @Post()
  create(@CurrentUser() user: User, @Body() body: CreateListDto) {
    return this.lists.create(user.id, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateListDto,
  ) {
    return this.lists.update(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @ApiQuery({
    name: 'onlyIfEmpty',
    required: false,
    description: 'Refuse (409) a list that has cards, archived ones included.',
  })
  @ApiConflictResponse({ description: 'The list has cards (onlyIfEmpty)' })
  remove(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('onlyIfEmpty', new ParseBoolPipe({ optional: true }))
    onlyIfEmpty?: boolean,
  ) {
    return this.lists.remove(user.id, id, onlyIfEmpty);
  }
}

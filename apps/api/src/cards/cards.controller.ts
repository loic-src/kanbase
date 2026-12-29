import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { ApiErrors, ApiId, ApiSession } from '../common/api-docs.decorator.js';
import type { User } from '../generated/prisma/client.js';
import { CardsService } from './cards.service.js';
import { CardResponseDto } from './dto/card-response.dto.js';
import { CreateCardDto, UpdateCardDto } from './dto/card.dto.js';
import { TaskResponseDto } from './dto/task-response.dto.js';

@ApiTags('Cards')
@ApiSession()
@Controller('cards')
export class CardsController {
  constructor(private readonly cards: CardsService) {}

  @Get('mine')
  @ApiOperation({
    summary: 'List the tasks of the user',
    description:
      'The cards left to do on all their boards: neither archived nor in a finished list. Every card of a board they are alone on; on a shared one, only those assigned to them. Sorted by due date, those without one last, then by priority.',
  })
  @ApiOkResponse({
    type: [TaskResponseDto],
    description: 'The tasks, the most urgent first.',
  })
  mine(@CurrentUser() user: User) {
    return this.cards.mine(user.id);
  }

  @Post()
  @ApiOperation({
    summary: 'Create a card',
    description: 'In a list, after its last card unless a position is given.',
  })
  @ApiCreatedResponse({
    type: CardResponseDto,
    description: 'The card created.',
  })
  @ApiErrors({
    400: 'A field of the body is not valid.',
    404: 'No such list, or the user is not on its board.',
  })
  create(@CurrentUser() user: User, @Body() body: CreateCardDto) {
    return this.cards.create(user.id, body);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Change a card',
    description:
      'Edits it, moves it (listId, position or both), assigns it or archives it. Send only what changes. Moved to another board, it is no longer assigned to those who are not on that board.',
  })
  @ApiId('The card.')
  @ApiOkResponse({
    type: CardResponseDto,
    description: 'The card as changed, without its checklist.',
  })
  @ApiErrors({
    400: 'The id is not a UUID, a field of the body is not valid, or someone in assigneeIds is not on the board.',
    404: 'No such card or list, or the user is not on its board.',
  })
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateCardDto,
  ) {
    return this.cards.update(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a card',
    description:
      'For good, with its checklist. To put it aside instead, archive it with PATCH.',
  })
  @ApiId('The card.')
  @ApiNoContentResponse({ description: 'Deleted.' })
  @ApiErrors({
    400: 'The id is not a UUID.',
    404: 'No such card, or the user is not on its board.',
  })
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.cards.remove(user.id, id);
  }
}

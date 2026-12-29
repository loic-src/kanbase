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
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { User } from '../generated/prisma/client.js';
import { CardsService } from './cards.service.js';
import { CreateCardDto, UpdateCardDto } from './dto/card.dto.js';

@ApiTags('Cards')
@ApiCookieAuth()
@ApiNotFoundResponse()
@Controller('cards')
export class CardsController {
  constructor(private readonly cards: CardsService) {}

  /**
   * The cards overdue or due in the coming days on all the user's boards, the
   * most urgent first: open ones, theirs or assigned to nobody.
   */
  @Get('due')
  due(@CurrentUser() user: User) {
    return this.cards.due(user.id);
  }

  /**
   * The user's tasks, the most urgent first, those without a date last: the
   * open cards of the boards they are alone on, and those assigned to them on
   * shared ones.
   */
  @Get('mine')
  mine(@CurrentUser() user: User) {
    return this.cards.mine(user.id);
  }

  @Post()
  create(@CurrentUser() user: User, @Body() body: CreateCardDto) {
    return this.cards.create(user.id, body);
  }

  /** Edits the card; move it with listId and/or position, archive it with archived. */
  @Patch(':id')
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateCardDto,
  ) {
    return this.cards.update(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.cards.remove(user.id, id);
  }
}

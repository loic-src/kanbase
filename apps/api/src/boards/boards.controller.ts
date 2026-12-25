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
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { User } from '../generated/prisma/client.js';
import { BoardsService } from './boards.service.js';
import { CreateBoardDto, UpdateBoardDto } from './dto/board.dto.js';

@ApiTags('Boards')
@ApiCookieAuth()
@Controller('boards')
export class BoardsController {
  constructor(private readonly boards: BoardsService) {}

  @Get()
  findAll(@CurrentUser() user: User) {
    return this.boards.findAll(user.id);
  }

  @Post()
  create(@CurrentUser() user: User, @Body() body: CreateBoardDto) {
    return this.boards.create(user.id, body);
  }

  /** The full board: lists, cards and checklists, ordered by position. */
  @Get(':id')
  @ApiNotFoundResponse()
  findOne(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.boards.findOne(user.id, id);
  }

  /** Raised by every change: tells whether the board shown is up to date. */
  @Get(':id/version')
  @ApiNotFoundResponse()
  version(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.boards.version(user.id, id);
  }

  @Patch(':id')
  @ApiNotFoundResponse()
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateBoardDto,
  ) {
    return this.boards.update(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @ApiForbiddenResponse({ description: 'An editor cannot delete the board' })
  @ApiNotFoundResponse()
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.boards.remove(user.id, id);
  }
}

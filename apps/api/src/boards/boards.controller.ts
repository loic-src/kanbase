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
import { BoardsService } from './boards.service.js';
import {
  BoardResponseDto,
  BoardDetailResponseDto,
  BoardVersionResponseDto,
} from './dto/board-response.dto.js';
import { CreateBoardDto, UpdateBoardDto } from './dto/board.dto.js';

@ApiTags('Boards')
@ApiSession()
@Controller('boards')
export class BoardsController {
  constructor(private readonly boards: BoardsService) {}

  @Get()
  @ApiOperation({
    summary: 'List the boards of the user',
    description: 'Those they own and those they edit, without their lists.',
  })
  @ApiOkResponse({
    type: [BoardResponseDto],
    description: 'The boards, oldest first.',
  })
  findAll(@CurrentUser() user: User) {
    return this.boards.findAll(user.id);
  }

  @Post()
  @ApiOperation({
    summary: 'Create a board',
    description:
      'With three lists, named in the language asked for: to do, in progress and done. The user becomes its owner.',
  })
  @ApiCreatedResponse({
    type: BoardResponseDto,
    description: 'The board created, without its lists.',
  })
  @ApiErrors({ 400: 'A field of the body is not valid.' })
  create(@CurrentUser() user: User, @Body() body: CreateBoardDto) {
    return this.boards.create(user.id, body);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Read a whole board',
    description:
      'With its lists, their cards (archived ones included) and their checklists, each sorted by position.',
  })
  @ApiId('The board.')
  @ApiOkResponse({
    type: BoardDetailResponseDto,
    description: 'The board and all it holds.',
  })
  @ApiErrors({
    400: 'The id is not a UUID.',
    404: 'No such board, or the user is not on it.',
  })
  findOne(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.boards.findOne(user.id, id);
  }

  @Get(':id/version')
  @ApiOperation({
    summary: 'Read the version of a board',
    description:
      'Every change to the board, or to what is in it, raises it: a cheap way to know whether the copy shown is out of date.',
  })
  @ApiId('The board.')
  @ApiOkResponse({
    type: BoardVersionResponseDto,
    description: 'The current version.',
  })
  @ApiErrors({
    400: 'The id is not a UUID.',
    404: 'No such board, or the user is not on it.',
  })
  version(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.boards.version(user.id, id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Change a board',
    description: 'Its title, description or color. Send only what changes.',
  })
  @ApiId('The board.')
  @ApiOkResponse({
    type: BoardResponseDto,
    description: 'The board as changed, without its lists.',
  })
  @ApiErrors({
    400: 'The id is not a UUID, or a field of the body is not valid.',
    404: 'No such board, or the user is not on it.',
  })
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateBoardDto,
  ) {
    return this.boards.update(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a board',
    description:
      'With all it holds, for everyone on it. Only its owner can. It cannot be undone.',
  })
  @ApiId('The board.')
  @ApiNoContentResponse({ description: 'Deleted.' })
  @ApiErrors({
    400: 'The id is not a UUID.',
    403: 'The user is an editor of the board, not its owner.',
    404: 'No such board, or the user is not on it.',
  })
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.boards.remove(user.id, id);
  }
}

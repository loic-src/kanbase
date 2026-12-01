import {
  Body,
  Controller,
  Delete,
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
import { ChecklistService } from './checklist.service.js';
import {
  CreateChecklistItemDto,
  UpdateChecklistItemDto,
} from './dto/checklist-item.dto.js';

@ApiTags('Checklist')
@ApiCookieAuth()
@ApiNotFoundResponse()
@Controller()
export class ChecklistController {
  constructor(private readonly checklist: ChecklistService) {}

  @Post('cards/:cardId/checklist')
  create(
    @CurrentUser() user: User,
    @Param('cardId', ParseUUIDPipe) cardId: string,
    @Body() body: CreateChecklistItemDto,
  ) {
    return this.checklist.create(user.id, cardId, body);
  }

  @Patch('checklist/:id')
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateChecklistItemDto,
  ) {
    return this.checklist.update(user.id, id, body);
  }

  @Delete('checklist/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.checklist.remove(user.id, id);
  }
}

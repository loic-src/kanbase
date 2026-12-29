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
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { ApiErrors, ApiId, ApiSession } from '../common/api-docs.decorator.js';
import type { User } from '../generated/prisma/client.js';
import { ChecklistService } from './checklist.service.js';
import { ChecklistItemResponseDto } from './dto/checklist-item-response.dto.js';
import {
  CreateChecklistItemDto,
  UpdateChecklistItemDto,
} from './dto/checklist-item.dto.js';

@ApiTags('Checklist')
@ApiSession()
@Controller()
export class ChecklistController {
  constructor(private readonly checklist: ChecklistService) {}

  @Post('cards/:cardId/checklist')
  @ApiOperation({
    summary: 'Add an item to a checklist',
    description:
      'Unchecked, after the last item of the card unless a position is given.',
  })
  @ApiId('The card.', 'cardId')
  @ApiCreatedResponse({
    type: ChecklistItemResponseDto,
    description: 'The item created.',
  })
  @ApiErrors({
    400: 'The id is not a UUID, or a field of the body is not valid.',
    404: 'No such card, or the user is not on its board.',
  })
  create(
    @CurrentUser() user: User,
    @Param('cardId', ParseUUIDPipe) cardId: string,
    @Body() body: CreateChecklistItemDto,
  ) {
    return this.checklist.create(user.id, cardId, body);
  }

  @Patch('checklist/:id')
  @ApiOperation({
    summary: 'Change a checklist item',
    description:
      'Checks it, rewrites it or moves it within its card. Send only what changes.',
  })
  @ApiId('The item.')
  @ApiOkResponse({
    type: ChecklistItemResponseDto,
    description: 'The item as changed.',
  })
  @ApiErrors({
    400: 'The id is not a UUID, or a field of the body is not valid.',
    404: 'No such item, or the user is not on its board.',
  })
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateChecklistItemDto,
  ) {
    return this.checklist.update(user.id, id, body);
  }

  @Delete('checklist/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a checklist item' })
  @ApiId('The item.')
  @ApiNoContentResponse({ description: 'Deleted.' })
  @ApiErrors({
    400: 'The id is not a UUID.',
    404: 'No such item, or the user is not on its board.',
  })
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.checklist.remove(user.id, id);
  }
}

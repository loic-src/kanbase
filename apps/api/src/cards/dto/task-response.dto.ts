import { ApiProperty, PickType } from '@nestjs/swagger';
import type { Task } from '@kanbase/shared';
import { BoardResponseDto } from '../../boards/dto/board-response.dto.js';
import { ListResponseDto } from '../../lists/dto/list-response.dto.js';
import { CardResponseDto } from './card-response.dto.js';

class TaskBoardDto extends PickType(BoardResponseDto, [
  'id',
  'title',
  'color',
]) {}

class TaskListDto extends PickType(ListResponseDto, ['title', 'color']) {
  @ApiProperty({ description: 'The board the list is on.' })
  board: TaskBoardDto;
}

export class TaskResponseDto
  extends PickType(CardResponseDto, ['id', 'title', 'priority', 'dueDate'])
  implements Task
{
  @ApiProperty({ description: 'The list the card is in.' })
  list: TaskListDto;
}

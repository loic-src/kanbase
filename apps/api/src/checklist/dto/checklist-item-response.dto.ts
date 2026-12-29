import { ApiProperty } from '@nestjs/swagger';
import type { ChecklistItem } from '@kanbase/shared';

export class ChecklistItemResponseDto implements ChecklistItem {
  @ApiProperty({ format: 'uuid', description: 'Id of the item.' })
  id: string;

  @ApiProperty({ format: 'uuid', description: 'The card it is on.' })
  cardId: string;

  @ApiProperty({ example: 'Review the PR', description: 'What is to be done.' })
  text: string;

  @ApiProperty({ description: 'Whether it is checked.' })
  done: boolean;

  @ApiProperty({ example: 1, description: 'Sort key in its card.' })
  position: number;
}

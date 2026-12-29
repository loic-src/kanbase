import { ApiProperty } from '@nestjs/swagger';
import { Color, type List } from '@kanbase/shared';

export class ListResponseDto implements List {
  @ApiProperty({ format: 'uuid', description: 'Id of the list.' })
  id: string;

  @ApiProperty({ format: 'uuid', description: 'The board it is on.' })
  boardId: string;

  @ApiProperty({ example: 'To do', description: 'Its title.' })
  title: string;

  @ApiProperty({ example: 1, description: 'Sort key on its board.' })
  position: number;

  @ApiProperty({ enum: Color, description: 'Its color, from the palette.' })
  color: Color;

  @ApiProperty({ description: 'Whether its cards are finished.' })
  done: boolean;
}

import { ApiProperty } from '@nestjs/swagger';
import { type Card, Priority, type RichTextDoc } from '@kanbase/shared';
import { RICH_TEXT_EXAMPLE } from '../../common/rich-text-field.decorator.js';

export class CardResponseDto implements Card {
  @ApiProperty({ format: 'uuid', description: 'Id of the card.' })
  id: string;

  @ApiProperty({ format: 'uuid', description: 'The list it is in.' })
  listId: string;

  @ApiProperty({ example: 'Write the specs', description: 'Its title.' })
  title: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    example: RICH_TEXT_EXAMPLE,
    description: 'Rich text, as a Tiptap document; null when there is none.',
  })
  description: RichTextDoc | null;

  @ApiProperty({
    enum: Priority,
    nullable: true,
    description: 'null when there is none.',
  })
  priority: Priority | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    example: '2026-12-25T12:00:00.000Z',
    description: 'null when there is none.',
  })
  dueDate: string | null;

  @ApiProperty({ example: 1, description: 'Sort key in its list.' })
  position: number;

  @ApiProperty({ description: 'Whether it was put in the archives.' })
  archived: boolean;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'Ids of the users it is assigned to, all on its board.',
  })
  assigneeIds: string[];
}

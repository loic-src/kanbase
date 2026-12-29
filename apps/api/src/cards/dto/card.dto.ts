import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  BOARD_PEOPLE_MAX,
  Priority,
  type CreateCardRequest,
  type RichTextDoc,
  type UpdateCardRequest,
} from '@kanbase/shared';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsISO8601,
  IsOptional,
  IsUUID,
  ValidateBy,
} from 'class-validator';
import { Omittable } from '../../common/omittable.decorator.js';
import { PositionField } from '../../common/position-field.decorator.js';
import { RichTextField } from '../../common/rich-text-field.decorator.js';
import { TextField } from '../../common/text-field.decorator.js';

const PRIORITIES = Object.values(Priority);

export class CreateCardDto implements CreateCardRequest {
  @ApiProperty({ format: 'uuid', description: 'The list to put it in.' })
  @IsUUID()
  listId: string;

  @TextField(200, 'Write the specs', 'Title of the card.')
  title: string;

  @PositionField()
  position?: number;
}

export class UpdateCardDto implements UpdateCardRequest {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Moves the card to this list (appended if no position).',
  })
  @Omittable()
  @IsUUID()
  listId?: string;

  @Omittable()
  @TextField(200, 'Write the specs', 'Title of the card.')
  title?: string;

  @RichTextField()
  description?: RichTextDoc | null;

  @ApiPropertyOptional({
    enum: PRIORITIES,
    nullable: true,
    description: 'Optional (none by default); null clears it.',
  })
  @IsOptional()
  @IsIn(PRIORITIES)
  priority?: Priority | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    format: 'date-time',
    example: '2026-12-25T12:00:00.000Z',
    description: 'An ISO 8601 date; null clears it.',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  @ValidateBy({
    name: 'readableDate',
    validator: {
      // ISO 8601 also writes dates by week or without dashes: Date does not.
      validate: (value) => !Number.isNaN(Date.parse(String(value))),
      defaultMessage: () => 'dueDate must be a date such as 2026-12-25',
    },
  })
  dueDate?: string | null;

  @PositionField()
  position?: number;

  @ApiPropertyOptional({
    description: 'true puts the card in the archives, false takes it out.',
  })
  @Omittable()
  @IsBoolean()
  archived?: boolean;

  @ApiPropertyOptional({
    format: 'uuid',
    maxItems: BOARD_PEOPLE_MAX,
    uniqueItems: true,
    description:
      'Everyone the card is assigned to, all on its board; replaces the previous ones.',
  })
  @Omittable()
  @IsArray()
  @ArrayMaxSize(BOARD_PEOPLE_MAX)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  assigneeIds?: string[];
}

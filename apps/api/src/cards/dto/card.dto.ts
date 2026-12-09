import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Priority,
  type CreateCardRequest,
  type UpdateCardRequest,
} from '@kanbase/shared';
import {
  IsBoolean,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { Omittable } from '../../common/omittable.decorator.js';
import { PositionField } from '../../common/position-field.decorator.js';
import { TextField } from '../../common/text-field.decorator.js';

const PRIORITIES = Object.values(Priority);

export class CreateCardDto implements CreateCardRequest {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  listId: string;

  @TextField(200, 'Rédiger les specs')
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
  @TextField(200, 'Rédiger les specs')
  title?: string;

  @ApiPropertyOptional({
    nullable: true,
    maxLength: 10000,
    description: 'Markdown; null clears it.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string | null;

  @ApiPropertyOptional({
    enum: PRIORITIES,
    nullable: true,
    description: 'Optional (none by default); null clears it.',
  })
  @IsOptional()
  @IsIn(PRIORITIES)
  priority?: Priority | null;

  @ApiPropertyOptional({
    nullable: true,
    format: 'date-time',
    description: 'null clears it.',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  dueDate?: string | null;

  @PositionField()
  position?: number;

  @ApiPropertyOptional()
  @Omittable()
  @IsBoolean()
  archived?: boolean;
}

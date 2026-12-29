import { ApiPropertyOptional } from '@nestjs/swagger';
import type {
  CreateChecklistItemRequest,
  UpdateChecklistItemRequest,
} from '@kanbase/shared';
import { IsBoolean } from 'class-validator';
import { Omittable } from '../../common/omittable.decorator.js';
import { PositionField } from '../../common/position-field.decorator.js';
import { TextField } from '../../common/text-field.decorator.js';

export class CreateChecklistItemDto implements CreateChecklistItemRequest {
  @TextField(500, 'Review the PR', 'What is to be done.')
  text: string;

  @PositionField()
  position?: number;
}

export class UpdateChecklistItemDto implements UpdateChecklistItemRequest {
  @Omittable()
  @TextField(500, 'Review the PR', 'What is to be done.')
  text?: string;

  @ApiPropertyOptional({ description: 'Whether it is checked.' })
  @Omittable()
  @IsBoolean()
  done?: boolean;

  @PositionField()
  position?: number;
}

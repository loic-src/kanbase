import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  Color,
  CreateListRequest,
  UpdateListRequest,
} from '@kanbase/shared';
import { IsBoolean, IsUUID } from 'class-validator';
import { ColorField } from '../../common/color-field.decorator.js';
import { Omittable } from '../../common/omittable.decorator.js';
import { PositionField } from '../../common/position-field.decorator.js';
import { TextField } from '../../common/text-field.decorator.js';

export class CreateListDto implements CreateListRequest {
  @ApiProperty({ format: 'uuid', description: 'The board to put it on.' })
  @IsUUID()
  boardId: string;

  @TextField(100, 'To do', 'Title of the list.')
  title: string;

  @PositionField()
  position?: number;

  @ColorField()
  color?: Color;
}

export class UpdateListDto implements UpdateListRequest {
  @Omittable()
  @TextField(100, 'To do', 'Title of the list.')
  title?: string;

  @PositionField()
  position?: number;

  @ColorField()
  color?: Color;

  @ApiPropertyOptional({ description: 'Whether its cards are finished.' })
  @Omittable()
  @IsBoolean()
  done?: boolean;
}

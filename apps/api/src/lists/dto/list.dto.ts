import { ApiProperty } from '@nestjs/swagger';
import type {
  Color,
  CreateListRequest,
  UpdateListRequest,
} from '@kanbase/shared';
import { IsUUID } from 'class-validator';
import { ColorField } from '../../common/color-field.decorator.js';
import { Omittable } from '../../common/omittable.decorator.js';
import { PositionField } from '../../common/position-field.decorator.js';
import { TextField } from '../../common/text-field.decorator.js';

export class CreateListDto implements CreateListRequest {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  boardId: string;

  @TextField(100, 'À faire')
  title: string;

  @PositionField()
  position?: number;

  @ColorField()
  color?: Color;
}

export class UpdateListDto implements UpdateListRequest {
  @Omittable()
  @TextField(100, 'À faire')
  title?: string;

  @PositionField()
  position?: number;

  @ColorField()
  color?: Color;
}

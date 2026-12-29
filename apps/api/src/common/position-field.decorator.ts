import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber } from 'class-validator';
import { Omittable } from './omittable.decorator.js';

/** Optional finite float used to order items (see position.ts). */
export function PositionField() {
  return applyDecorators(
    ApiPropertyOptional({
      description:
        'Sort key. At creation, omit it to append at the end. To move between two items, send the average of their positions.',
      example: 1.5,
    }),
    Omittable(),
    IsNumber({ allowNaN: false, allowInfinity: false }),
  );
}

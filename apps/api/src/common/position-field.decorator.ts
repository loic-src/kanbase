import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional } from 'class-validator';

/** Optional finite float used to order items (see position.ts). */
export function PositionField() {
  return applyDecorators(
    ApiPropertyOptional({
      description:
        'Sort key. Omit to append at the end; to move between two items, send the average of their positions.',
      example: 1.5,
    }),
    IsOptional(),
    IsNumber({ allowNaN: false, allowInfinity: false }),
  );
}

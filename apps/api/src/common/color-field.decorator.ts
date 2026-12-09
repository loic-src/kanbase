import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { COLORS } from '@kanbase/shared';
import { IsIn } from 'class-validator';
import { Omittable } from './omittable.decorator.js';

/** A colour of the palette; may be omitted, never null. */
export const ColorField = () =>
  applyDecorators(
    ApiPropertyOptional({
      enum: COLORS,
      description: 'Omitted at creation: the colour after the previous one.',
    }),
    Omittable(),
    IsIn(COLORS),
  );

import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { COLORS } from '@kanbase/shared';
import { IsIn } from 'class-validator';
import { Omittable } from './omittable.decorator.js';

/** A color of the palette; may be omitted, never null. */
export const ColorField = () =>
  applyDecorators(
    ApiPropertyOptional({
      enum: COLORS,
      description:
        'A color of the palette. At creation, omit it to get the one after the previous.',
    }),
    Omittable(),
    IsIn(COLORS),
  );

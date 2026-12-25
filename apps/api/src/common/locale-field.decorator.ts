import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { DEFAULT_LOCALE, LOCALES } from '@kanbase/shared';
import { IsIn } from 'class-validator';
import { Omittable } from './omittable.decorator.js';

/** An app language; may be omitted (English), not null. */
export function LocaleField(description: string) {
  return applyDecorators(
    ApiPropertyOptional({
      enum: LOCALES,
      default: DEFAULT_LOCALE,
      description,
    }),
    Omittable(),
    IsIn(LOCALES),
  );
}

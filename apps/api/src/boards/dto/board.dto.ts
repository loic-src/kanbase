import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  type Color,
  DEFAULT_LOCALE,
  LOCALES,
  type Locale,
  type CreateBoardRequest,
  type UpdateBoardRequest,
} from '@kanbase/shared';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ColorField } from '../../common/color-field.decorator.js';
import { Omittable } from '../../common/omittable.decorator.js';
import { TextField } from '../../common/text-field.decorator.js';

/** Optional plain text, trimmed; blank becomes null, and null clears it. */
function DescriptionField() {
  return applyDecorators(
    ApiPropertyOptional({
      nullable: true,
      maxLength: 280,
      example: 'Showcase site for the studio: gallery, pricing, contact.',
      description: 'Plain text, trimmed; blank or null clears it.',
    }),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim() || null : value,
    ),
    IsOptional(),
    IsString(),
    MaxLength(280),
  );
}

/** Language of the default lists; may be omitted (English), not null. */
function LocaleField() {
  return applyDecorators(
    ApiPropertyOptional({
      enum: LOCALES,
      default: DEFAULT_LOCALE,
      description: 'Language of the default lists, at creation only.',
    }),
    Omittable(),
    IsIn(LOCALES),
  );
}

export class CreateBoardDto implements CreateBoardRequest {
  @TextField(100, 'Freelance')
  title: string;

  @DescriptionField()
  description?: string | null;

  @LocaleField()
  locale?: Locale;

  @ColorField()
  color?: Color;
}

// Not PartialType(): it adds @IsOptional(), which would let null through.
export class UpdateBoardDto implements UpdateBoardRequest {
  @Omittable()
  @TextField(100, 'Freelance')
  title?: string;

  @DescriptionField()
  description?: string | null;

  @ColorField()
  color?: Color;
}

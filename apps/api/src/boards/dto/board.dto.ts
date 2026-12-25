import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  type Color,
  type Locale,
  type CreateBoardRequest,
  type UpdateBoardRequest,
} from '@kanbase/shared';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, NotContains } from 'class-validator';
import { ColorField } from '../../common/color-field.decorator.js';
import { LocaleField } from '../../common/locale-field.decorator.js';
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
    NotContains('\0'),
  );
}

export class CreateBoardDto implements CreateBoardRequest {
  @TextField(100, 'Freelance')
  title: string;

  @DescriptionField()
  description?: string | null;

  @LocaleField('Language of the default lists, at creation only.')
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

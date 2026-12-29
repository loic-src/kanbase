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
      type: String,
      nullable: true,
      maxLength: 280,
      example: 'Showcase site for the studio: gallery, pricing, contact.',
      description: 'Plain text, trimmed; blank or null means none.',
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
  @TextField(100, 'Freelance', 'Title of the board.')
  title: string;

  @DescriptionField()
  description?: string | null;

  @LocaleField('Language of the default lists.')
  locale?: Locale;

  @ColorField()
  color?: Color;
}

// Not PartialType(): it adds @IsOptional(), which would let null through.
export class UpdateBoardDto implements UpdateBoardRequest {
  @Omittable()
  @TextField(100, 'Freelance', 'Title of the board.')
  title?: string;

  @DescriptionField()
  description?: string | null;

  @ColorField()
  color?: Color;
}

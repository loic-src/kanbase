import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  BOARD_ICONS,
  DEFAULT_BOARD_ICON,
  DEFAULT_LOCALE,
  LOCALES,
  type BoardIcon,
  type Locale,
  type CreateBoardRequest,
  type UpdateBoardRequest,
} from '@kanbase/shared';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { Omittable } from '../../common/omittable.decorator.js';
import { TextField } from '../../common/text-field.decorator.js';

/** Optional plain text, trimmed; blank becomes null, and null clears it. */
function DescriptionField() {
  return applyDecorators(
    ApiPropertyOptional({
      nullable: true,
      maxLength: 280,
      example: 'Site vitrine du studio : galerie, tarifs, contact.',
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

/** One of the 41 icon keys; may be omitted, not null. */
function IconField() {
  return applyDecorators(
    ApiPropertyOptional({ enum: BOARD_ICONS, default: DEFAULT_BOARD_ICON }),
    Omittable(),
    IsIn(BOARD_ICONS),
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

  @IconField()
  icon?: BoardIcon;

  @LocaleField()
  locale?: Locale;
}

// Not PartialType(): it adds @IsOptional(), which would let null through.
export class UpdateBoardDto implements UpdateBoardRequest {
  @Omittable()
  @TextField(100, 'Freelance')
  title?: string;

  @DescriptionField()
  description?: string | null;

  @IconField()
  icon?: BoardIcon;
}

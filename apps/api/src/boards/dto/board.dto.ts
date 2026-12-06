import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import type { CreateBoardRequest, UpdateBoardRequest } from '@kanbase/shared';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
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

export class CreateBoardDto implements CreateBoardRequest {
  @TextField(100, 'Freelance')
  title: string;

  @DescriptionField()
  description?: string | null;
}

// Not PartialType(): it adds @IsOptional(), which would let null through.
export class UpdateBoardDto implements UpdateBoardRequest {
  @Omittable()
  @TextField(100, 'Freelance')
  title?: string;

  @DescriptionField()
  description?: string | null;
}

import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, MaxLength } from 'class-validator';

/** A required email, trimmed and lowercased: how it is stored and compared. */
export function EmailField(description: string, example = 'ada@example.com') {
  return applyDecorators(
    ApiProperty({
      format: 'email',
      maxLength: 254,
      example,
      description: `${description} Trimmed and lowercased.`,
    }),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim().toLowerCase() : value,
    ),
    IsEmail(),
    MaxLength(254),
  );
}

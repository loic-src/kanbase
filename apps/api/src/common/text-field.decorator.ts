import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, NotContains } from 'class-validator';

/** A required, trimmed, non-empty string of at most maxLength characters. */
export function TextField(
  maxLength: number,
  example: string,
  description: string,
) {
  return applyDecorators(
    ApiProperty({
      minLength: 1,
      maxLength,
      example,
      description: `${description} Trimmed.`,
    }),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim() : value,
    ),
    IsString(),
    IsNotEmpty(),
    MaxLength(maxLength),
    // PostgreSQL stores every character but this one.
    NotContains('\0'),
  );
}

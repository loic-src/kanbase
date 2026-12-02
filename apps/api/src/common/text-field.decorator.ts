import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/** A required, trimmed, non-empty string of at most maxLength characters. */
export function TextField(maxLength: number, example?: string) {
  return applyDecorators(
    ApiProperty({ maxLength, example }),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim() : value,
    ),
    IsString(),
    IsNotEmpty(),
    MaxLength(maxLength),
  );
}

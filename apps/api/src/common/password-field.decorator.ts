import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

/** A required password of 8 to 128 characters, kept as typed (never trimmed). */
export function PasswordField() {
  return applyDecorators(
    ApiProperty({
      minLength: 8,
      maxLength: 128,
      example: 'correct-horse',
      description: 'The password chosen, kept as typed.',
    }),
    IsString(),
    MinLength(8),
    // Bounds the cost of hashing.
    MaxLength(128),
  );
}

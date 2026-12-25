import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, MaxLength } from 'class-validator';

/**
 * A required email, trimmed and lowercased: how it is stored and compared.
 * Without quotes: `"any text"@domain` is a valid address, and invitations
 * quote the address of who sends them.
 */
export function EmailField() {
  return applyDecorators(
    ApiProperty({ example: 'ada@example.com' }),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim().toLowerCase() : value,
    ),
    IsEmail({ blacklisted_chars: '"' }),
    MaxLength(254),
  );
}

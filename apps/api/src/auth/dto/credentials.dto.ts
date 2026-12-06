import { ApiProperty } from '@nestjs/swagger';
import type { AuthCredentials, RegisterRequest } from '@kanbase/shared';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { TextField } from '../../common/text-field.decorator.js';

export class CredentialsDto implements AuthCredentials {
  @ApiProperty({ example: 'ada@example.com' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty({ minLength: 8, maxLength: 128, example: 'correct-horse' })
  @IsString()
  @MinLength(8)
  // Bounds the cost of hashing.
  @MaxLength(128)
  password: string;
}

export class RegisterDto extends CredentialsDto implements RegisterRequest {
  @TextField(50, 'Ada')
  firstName: string;

  @TextField(50, 'Lovelace')
  lastName: string;
}

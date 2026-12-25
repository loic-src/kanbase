import { ApiProperty } from '@nestjs/swagger';
import type { User as SharedUser } from '@kanbase/shared';
import type { User } from '../../generated/prisma/client.js';

export class UserResponseDto implements SharedUser {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'ada@example.com' })
  email: string;

  @ApiProperty({ description: 'Whether the user confirmed their address.' })
  emailVerified: boolean;

  @ApiProperty({
    example: 'Ada',
    description: 'Empty for accounts created before names were asked.',
  })
  firstName: string;

  @ApiProperty({
    example: 'Lovelace',
    description: 'Empty for accounts created before names were asked.',
  })
  lastName: string;

  @ApiProperty({ format: 'date-time' })
  createdAt: string;

  /** Keeps passwordHash out of every response. */
  static from(user: User): UserResponseDto {
    return {
      id: user.id,
      email: user.email,
      emailVerified: user.emailVerifiedAt !== null,
      firstName: user.firstName,
      lastName: user.lastName,
      createdAt: user.createdAt.toISOString(),
    };
  }
}

import { ApiProperty } from '@nestjs/swagger';
import type { User as SharedUser } from '@kanbase/shared';
import type { User } from '../../generated/prisma/client.js';

export class UserResponseDto implements SharedUser {
  @ApiProperty({ format: 'uuid', description: 'Id of the user.' })
  id: string;

  @ApiProperty({
    example: 'ada@example.com',
    description: 'The address to sign in with.',
  })
  email: string;

  @ApiProperty({ description: 'Whether the user confirmed their address.' })
  emailVerified: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Replaces the email once confirmed; null when none waits.',
  })
  pendingEmail: string | null;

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

  @ApiProperty({
    format: 'date-time',
    description: 'When the account was created.',
  })
  createdAt: string;

  /** Keeps passwordHash out of every response. */
  static from(user: User, pendingEmail: string | null): UserResponseDto {
    return {
      id: user.id,
      email: user.email,
      emailVerified: user.emailVerifiedAt !== null,
      pendingEmail,
      firstName: user.firstName,
      lastName: user.lastName,
      createdAt: user.createdAt.toISOString(),
    };
  }
}

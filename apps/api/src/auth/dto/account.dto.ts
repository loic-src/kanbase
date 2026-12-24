import { ApiProperty } from '@nestjs/swagger';
import type {
  ChangeEmailRequest,
  ChangePasswordRequest,
  UpdateProfileRequest,
} from '@kanbase/shared';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { EmailField } from '../../common/email-field.decorator.js';
import { PasswordField } from '../../common/password-field.decorator.js';
import { TextField } from '../../common/text-field.decorator.js';

export class UpdateProfileDto implements UpdateProfileRequest {
  @TextField(50, 'Ada')
  firstName: string;

  @TextField(50, 'Lovelace')
  lastName: string;
}

/** Proves who is asking: compared with the password, its rules not checked. */
class CurrentPasswordDto {
  @ApiProperty({ maxLength: 128, example: 'correct-horse' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  currentPassword: string;
}

export class ChangeEmailDto
  extends CurrentPasswordDto
  implements ChangeEmailRequest
{
  @EmailField()
  email: string;
}

export class ChangePasswordDto
  extends CurrentPasswordDto
  implements ChangePasswordRequest
{
  @PasswordField()
  newPassword: string;
}

import type {
  ChangeEmailRequest,
  ChangePasswordRequest,
  UpdateProfileRequest,
} from '@kanbase/shared';
import { CurrentPasswordField } from '../../common/current-password-field.decorator.js';
import { EmailField } from '../../common/email-field.decorator.js';
import { PasswordField } from '../../common/password-field.decorator.js';
import { TextField } from '../../common/text-field.decorator.js';

export class UpdateProfileDto implements UpdateProfileRequest {
  @TextField(50, 'Ada', 'First name.')
  firstName: string;

  @TextField(50, 'Lovelace', 'Last name.')
  lastName: string;
}

/** Proves who is asking. */
class CurrentPasswordDto {
  @CurrentPasswordField()
  currentPassword: string;
}

export class ChangeEmailDto
  extends CurrentPasswordDto
  implements ChangeEmailRequest
{
  @EmailField('The new address.', 'ada.lovelace@example.com')
  email: string;
}

export class ChangePasswordDto
  extends CurrentPasswordDto
  implements ChangePasswordRequest
{
  @PasswordField()
  newPassword: string;
}

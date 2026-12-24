import type { AuthCredentials, RegisterRequest } from '@kanbase/shared';
import { EmailField } from '../../common/email-field.decorator.js';
import { PasswordField } from '../../common/password-field.decorator.js';
import { TextField } from '../../common/text-field.decorator.js';

export class CredentialsDto implements AuthCredentials {
  @EmailField()
  email: string;

  @PasswordField()
  password: string;
}

export class RegisterDto extends CredentialsDto implements RegisterRequest {
  @TextField(50, 'Ada')
  firstName: string;

  @TextField(50, 'Lovelace')
  lastName: string;
}

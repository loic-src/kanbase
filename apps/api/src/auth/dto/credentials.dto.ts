import type { AuthCredentials, RegisterRequest } from '@kanbase/shared';
import { CurrentPasswordField } from '../../common/current-password-field.decorator.js';
import { EmailField } from '../../common/email-field.decorator.js';
import { PasswordField } from '../../common/password-field.decorator.js';
import { TextField } from '../../common/text-field.decorator.js';

export class CredentialsDto implements AuthCredentials {
  @EmailField()
  email: string;

  @CurrentPasswordField()
  password: string;
}

// Not a CredentialsDto: a subclass would keep its looser password.
export class RegisterDto implements RegisterRequest {
  @EmailField()
  email: string;

  @PasswordField()
  password: string;

  @TextField(50, 'Ada')
  firstName: string;

  @TextField(50, 'Lovelace')
  lastName: string;
}

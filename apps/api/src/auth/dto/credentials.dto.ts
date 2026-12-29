import type { AuthCredentials, RegisterRequest } from '@kanbase/shared';
import { CurrentPasswordField } from '../../common/current-password-field.decorator.js';
import { EmailField } from '../../common/email-field.decorator.js';
import { PasswordField } from '../../common/password-field.decorator.js';
import { TextField } from '../../common/text-field.decorator.js';

export class CredentialsDto implements AuthCredentials {
  @EmailField('The address of the account.')
  email: string;

  @CurrentPasswordField()
  password: string;
}

// Not a CredentialsDto: a subclass would keep its looser password.
export class RegisterDto implements RegisterRequest {
  @EmailField('The address to sign in with.')
  email: string;

  @PasswordField()
  password: string;

  @TextField(50, 'Ada', 'First name.')
  firstName: string;

  @TextField(50, 'Lovelace', 'Last name.')
  lastName: string;
}

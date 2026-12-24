import type {
  ForgotPasswordRequest,
  Locale,
  ResetPasswordRequest,
} from '@kanbase/shared';
import { EmailField } from '../../common/email-field.decorator.js';
import { LocaleField } from '../../common/locale-field.decorator.js';
import { PasswordField } from '../../common/password-field.decorator.js';
import { TextField } from '../../common/text-field.decorator.js';

export class ForgotPasswordDto implements ForgotPasswordRequest {
  @EmailField()
  email: string;

  @LocaleField('Language of the email.')
  locale?: Locale;
}

export class ResetPasswordDto implements ResetPasswordRequest {
  @TextField(100, 'token-from-the-email')
  token: string;

  @PasswordField()
  password: string;
}

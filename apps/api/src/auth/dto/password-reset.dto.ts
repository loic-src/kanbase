import type {
  ForgotPasswordRequest,
  Locale,
  ResetPasswordRequest,
} from '@kanbase/shared';
import { EmailField } from '../../common/email-field.decorator.js';
import { LocaleField } from '../../common/locale-field.decorator.js';
import { PasswordField } from '../../common/password-field.decorator.js';
import { LinkTokenField } from '../../common/link-token-field.decorator.js';

export class ForgotPasswordDto implements ForgotPasswordRequest {
  @EmailField('The address of the account.')
  email: string;

  @LocaleField('Language of the email.')
  locale?: Locale;
}

export class ResetPasswordDto implements ResetPasswordRequest {
  @LinkTokenField()
  token: string;

  @PasswordField()
  password: string;
}

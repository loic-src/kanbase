import type {
  AuthCredentials,
  ChangeEmailRequest,
  ChangePasswordRequest,
  RegisterRequest,
  UpdateProfileRequest,
} from '@kanbase/shared';

/** The API's limits (apps/api: auth DTOs). */
export const NAME_MAX = 50;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

/** Message keys under Auth.errors. */
export type FieldErrorKey =
  | 'firstNameRequired'
  | 'lastNameRequired'
  | 'emailRequired'
  | 'emailInvalid'
  | 'passwordRequired'
  | 'passwordTooShort'
  | 'tooLong'
  /** Set from the API's 409, never by validation. */
  | 'emailTaken'
  /** The same, for someone signed in: no link to the sign-in page. */
  | 'emailUsed'
  /** Set from the API's 403, never by validation. */
  | 'wrongPassword';

export interface FieldError {
  key: FieldErrorKey;
  values?: Record<string, number>;
}

export type FieldErrors<T> = Partial<Record<keyof T, FieldError>>;

// Enough to catch a typo (and a 1-letter TLD, which the API's IsEmail
// refuses); the API has the last word.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function checkName(
  value: string,
  required: FieldErrorKey,
): FieldError | undefined {
  const name = value.trim();
  if (!name) return { key: required };
  if (name.length > NAME_MAX)
    return { key: 'tooLong', values: { max: NAME_MAX } };
  return undefined;
}

function checkEmail(value: string): FieldError | undefined {
  const email = value.trim();
  if (!email) return { key: 'emailRequired' };
  if (!EMAIL.test(email)) return { key: 'emailInvalid' };
  return undefined;
}

/** A password already chosen is only checked to be filled. */
function checkFilled(password: string): FieldError | undefined {
  return password ? undefined : { key: 'passwordRequired' };
}

function checkNewPassword(password: string): FieldError | undefined {
  if (password.length > 0 && password.length < PASSWORD_MIN) {
    const missing = PASSWORD_MIN - password.length;
    return { key: 'passwordTooShort', values: { missing } };
  }
  if (password.length > PASSWORD_MAX)
    return { key: 'tooLong', values: { max: PASSWORD_MAX } };
  return checkFilled(password);
}

/** Only the defined errors, so a valid form gives {}. */
function compact<T>(errors: FieldErrors<T>): FieldErrors<T> {
  return Object.fromEntries(
    Object.entries(errors).filter(([, error]) => error !== undefined),
  ) as FieldErrors<T>;
}

export function validateSignUp(
  values: RegisterRequest,
): FieldErrors<RegisterRequest> {
  return compact<RegisterRequest>({
    firstName: checkName(values.firstName, 'firstNameRequired'),
    lastName: checkName(values.lastName, 'lastNameRequired'),
    email: checkEmail(values.email),
    password: checkNewPassword(values.password),
  });
}

export function validateProfile(
  values: UpdateProfileRequest,
): FieldErrors<UpdateProfileRequest> {
  return compact<UpdateProfileRequest>({
    firstName: checkName(values.firstName, 'firstNameRequired'),
    lastName: checkName(values.lastName, 'lastNameRequired'),
  });
}

export function validateEmailChange(
  values: ChangeEmailRequest,
): FieldErrors<ChangeEmailRequest> {
  return compact<ChangeEmailRequest>({
    email: checkEmail(values.email),
    currentPassword: checkFilled(values.currentPassword),
  });
}

export function validatePasswordChange(
  values: ChangePasswordRequest,
): FieldErrors<ChangePasswordRequest> {
  return compact<ChangePasswordRequest>({
    currentPassword: checkFilled(values.currentPassword),
    newPassword: checkNewPassword(values.newPassword),
  });
}

export function validateForgotPassword(values: {
  email: string;
}): FieldErrors<{ email: string }> {
  return compact<{ email: string }>({ email: checkEmail(values.email) });
}

export function validateResetPassword(values: {
  password: string;
}): FieldErrors<{ password: string }> {
  return compact<{ password: string }>({
    password: checkNewPassword(values.password),
  });
}

/** Sign-in only checks the password is filled: it reveals no rule. */
export function validateLogin(
  values: AuthCredentials,
): FieldErrors<AuthCredentials> {
  return compact<AuthCredentials>({
    email: checkEmail(values.email),
    password: checkFilled(values.password),
  });
}

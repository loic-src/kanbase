import type {
  AuthCredentials,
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
  | 'emailTaken';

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

/** Only the defined errors, so a valid form gives {}. */
function compact<T>(errors: FieldErrors<T>): FieldErrors<T> {
  return Object.fromEntries(
    Object.entries(errors).filter(([, error]) => error !== undefined),
  ) as FieldErrors<T>;
}

export function validateSignUp(
  values: RegisterRequest,
): FieldErrors<RegisterRequest> {
  const { password } = values;
  return compact<RegisterRequest>({
    firstName: checkName(values.firstName, 'firstNameRequired'),
    lastName: checkName(values.lastName, 'lastNameRequired'),
    email: checkEmail(values.email),
    password: !password
      ? { key: 'passwordRequired' }
      : password.length < PASSWORD_MIN
        ? {
            key: 'passwordTooShort',
            values: { missing: PASSWORD_MIN - password.length },
          }
        : password.length > PASSWORD_MAX
          ? { key: 'tooLong', values: { max: PASSWORD_MAX } }
          : undefined,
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

/** Sign-in only checks the password is filled: it reveals no rule. */
export function validateLogin(
  values: AuthCredentials,
): FieldErrors<AuthCredentials> {
  return compact<AuthCredentials>({
    email: checkEmail(values.email),
    password: values.password ? undefined : { key: 'passwordRequired' },
  });
}

import 'reflect-metadata';
import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  Max,
  Min,
  ValidateIf,
  validateSync,
} from 'class-validator';

/** Both or neither: a key without a sender, or the reverse, sends nothing. */
const IfEmailIsSetUp = () =>
  ValidateIf(
    (env: Env) =>
      env.RESEND_API_KEY !== undefined || env.EMAIL_FROM !== undefined,
  );

export class Env {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: 'development' | 'test' | 'production' = 'development';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 3000;

  /** Origin of the web app: allowed by CORS, and where the emails' links go. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/\/$/, '') : value,
  )
  @Matches(/^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/, {
    message: 'CORS_ORIGIN must be an http(s) origin, without a path',
  })
  CORS_ORIGIN = 'http://localhost:3001';

  @Matches(/^postgres(ql)?:\/\//, {
    message: 'DATABASE_URL must be a postgresql:// URL',
  })
  DATABASE_URL: string;

  /** Signs the session JWT. Generate with: openssl rand -base64 48 */
  @IsString()
  @MinLength(32)
  JWT_SECRET: string;

  /**
   * Shared with the web app's /api relay, which sends it with the client's
   * IP: the login rate limit then counts that IP instead of the relay's.
   * Unset: no relayed IP is trusted. Generate with: openssl rand -base64 48
   */
  @IsOptional()
  @IsString()
  @MinLength(32)
  RELAY_SECRET?: string;

  /**
   * Sends the emails (https://resend.com). Unset: they show in the console
   * in development, and none can be sent in production.
   */
  @IfEmailIsSetUp()
  @IsString()
  @IsNotEmpty()
  RESEND_API_KEY?: string;

  /** Sender of the emails, on a domain verified in Resend. */
  @IfEmailIsSetUp()
  @IsString()
  @IsNotEmpty()
  EMAIL_FROM?: string;

  /** Changed only by the web e2e tests, which read the emails locally. */
  @Matches(/^https?:\/\//, { message: 'RESEND_API_URL must be a URL' })
  RESEND_API_URL = 'https://api.resend.com';
}

/** Validates process.env at startup; throws with every invalid variable. */
export function validateEnv(config: Record<string, unknown>): Env {
  const env = plainToInstance(Env, config, {
    exposeDefaultValues: true,
  });
  const errors = validateSync(env, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors
      .map(
        (e) =>
          `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`,
      )
      .join('; ');
    throw new Error(`Invalid environment variables: ${details}`);
  }
  return env;
}

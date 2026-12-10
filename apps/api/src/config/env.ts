import 'reflect-metadata';
import { plainToInstance, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  Max,
  Min,
  validateSync,
} from 'class-validator';

export class Env {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: 'development' | 'test' | 'production' = 'development';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 3000;

  /** Origin of the web app, allowed by CORS. */
  @IsString()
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

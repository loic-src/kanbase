import { ValidateIf } from 'class-validator';

/**
 * The property may be omitted, but not null: unlike @IsOptional(), null is
 * still validated (and rejected by a type check). Use @IsOptional() only for
 * fields that can really be cleared with null.
 */
export const Omittable = () =>
  ValidateIf((_object, value: unknown) => value !== undefined);

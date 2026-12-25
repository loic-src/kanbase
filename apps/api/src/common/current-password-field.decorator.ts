import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/**
 * A password to compare with the one chosen: the rules for choosing one are
 * not checked, so that one too short is simply wrong.
 */
export const CurrentPasswordField = () =>
  applyDecorators(
    ApiProperty({ maxLength: 128, example: 'correct-horse' }),
    IsString(),
    IsNotEmpty(),
    MaxLength(128),
  );

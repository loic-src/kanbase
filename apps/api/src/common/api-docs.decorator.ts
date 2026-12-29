import { STATUS_CODES } from 'node:http';
import { applyDecorators } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiHeader,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiResponse,
} from '@nestjs/swagger';
import { DEFAULT_LOCALE, InvitationRefusal, LOCALES } from '@kanbase/shared';

/** What Nest answers for every error. */
class ErrorResponseDto {
  @ApiProperty({ example: 400, description: 'The HTTP status.' })
  statusCode: number;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: ['property example should not exist'],
    description:
      'What went wrong, for developers. A list when the body is not valid: one message per problem.',
  })
  message: string | string[];

  @ApiPropertyOptional({
    example: 'Bad Request',
    description: 'The name of the HTTP status; not always there.',
  })
  error?: string;

  @ApiPropertyOptional({
    enum: InvitationRefusal,
    description: 'Why an invitation was refused; only on those 403s and 409s.',
  })
  code?: InvitationRefusal;
}

/** The errors of a route: when each status is answered. */
export const ApiErrors = (errors: Record<number, string>) =>
  applyDecorators(
    ...Object.entries(errors).map(([status, description]) =>
      ApiResponse({
        status: Number(status),
        description,
        type: ErrorResponseDto,
        // Otherwise every status shows the same example, a 400.
        example: {
          statusCode: Number(status),
          message:
            status === '400'
              ? ['property example should not exist']
              : STATUS_CODES[status],
          // The first one the description names: only invitations have some.
          code: /[A-Z]+_[A-Z_]+/.exec(description)?.[0],
        },
        ...(status === '429' && {
          headers: {
            'Retry-After': {
              description: 'Seconds to wait before trying again.',
              schema: { type: 'integer' },
            },
          },
        }),
      }),
    ),
  );

/** A route, or a controller, that needs a session: all but the @Public() ones. */
export const ApiSession = () =>
  applyDecorators(
    ApiCookieAuth(),
    ApiErrors({ 401: 'No session, or one that expired or was closed.' }),
  );

/** An id in the path. */
export const ApiId = (description: string, name = 'id') =>
  ApiParam({ name, format: 'uuid', description });

/** A route that sends an email: its language, read by requestLocale(). */
export const ApiEmailLanguage = () =>
  ApiHeader({
    name: 'Accept-Language',
    required: false,
    description: 'Language of the email sent.',
    schema: { type: 'string', enum: [...LOCALES], default: DEFAULT_LOCALE },
  });

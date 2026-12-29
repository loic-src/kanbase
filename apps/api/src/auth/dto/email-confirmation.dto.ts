import { ApiProperty } from '@nestjs/swagger';
import type { ConfirmedEmail, ConfirmEmailRequest } from '@kanbase/shared';
import { LinkTokenField } from '../../common/link-token-field.decorator.js';

export class ConfirmEmailDto implements ConfirmEmailRequest {
  @LinkTokenField()
  token: string;
}

export class ConfirmedEmailDto implements ConfirmedEmail {
  @ApiProperty({
    example: 'ada@example.com',
    description: 'The address confirmed, now the one of the account.',
  })
  email: string;
}

import type { InvitationTokenRequest, InviteRequest } from '@kanbase/shared';
import { EmailField } from '../../common/email-field.decorator.js';
import { LinkTokenField } from '../../common/link-token-field.decorator.js';

export class InviteDto implements InviteRequest {
  @EmailField('The address to invite.', 'grace@example.com')
  email: string;
}

export class InvitationTokenDto implements InvitationTokenRequest {
  @LinkTokenField()
  token: string;
}

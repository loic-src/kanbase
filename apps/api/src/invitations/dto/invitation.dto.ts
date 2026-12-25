import type { InviteRequest } from '@kanbase/shared';
import { EmailField } from '../../common/email-field.decorator.js';

export class InviteDto implements InviteRequest {
  @EmailField()
  email: string;
}

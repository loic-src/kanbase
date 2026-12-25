import { InvitationRefusal } from '@kanbase/shared';
import { ApiError } from '../../lib/api';

/** Which refusal the API gave an invitation, if it is one of its own. */
export function refusalOf(error: unknown): InvitationRefusal | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const { body } = error;
  if (typeof body !== 'object' || body === null || !('code' in body))
    return undefined;
  return Object.values(InvitationRefusal).find((code) => code === body.code);
}

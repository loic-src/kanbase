import { HttpException, HttpStatus } from '@nestjs/common';
import { InvitationRefusal } from '@kanbase/shared';

const REFUSALS: Record<InvitationRefusal, [HttpStatus, string]> = {
  EMAIL_NOT_CONFIRMED: [
    HttpStatus.FORBIDDEN,
    'Confirm your own address before inviting',
  ],
  OTHER_ADDRESS: [
    HttpStatus.FORBIDDEN,
    'This invitation was sent to another address',
  ],
  ALREADY_MEMBER: [HttpStatus.CONFLICT, 'Already on the board'],
  ALREADY_INVITED: [HttpStatus.CONFLICT, 'Already invited: resend it instead'],
  BOARD_FULL: [HttpStatus.CONFLICT, 'The board is full'],
};

/** A refusal whose `code` tells the web app which one it is. */
export function refusal(code: InvitationRefusal): HttpException {
  const [statusCode, message] = REFUSALS[code];
  return new HttpException({ statusCode, message, code }, statusCode);
}

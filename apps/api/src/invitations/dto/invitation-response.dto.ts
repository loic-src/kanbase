import { ApiProperty } from '@nestjs/swagger';
import type {
  Invitation,
  InvitationLink,
  JoinedBoard,
  ReceivedInvitation,
} from '@kanbase/shared';

export class InvitationResponseDto implements Invitation {
  @ApiProperty({ format: 'uuid', description: 'Id of the invitation.' })
  id: string;

  @ApiProperty({
    example: 'grace@example.com',
    description: 'The address invited.',
  })
  email: string;

  @ApiProperty({
    format: 'date-time',
    description: 'When the person was invited.',
  })
  createdAt: string;

  @ApiProperty({
    format: 'date-time',
    description: 'When its link stops working; perhaps already past.',
  })
  expiresAt: string;
}

export class ReceivedInvitationResponseDto implements ReceivedInvitation {
  @ApiProperty({ format: 'uuid', description: 'Id of the invitation.' })
  id: string;

  @ApiProperty({ example: 'Freelance', description: 'Title of the board.' })
  boardTitle: string;

  @ApiProperty({
    example: 'ada@example.com',
    description: 'Address of the owner of the board.',
  })
  invitedBy: string;

  @ApiProperty({
    format: 'date-time',
    description: 'When it can no longer be accepted.',
  })
  expiresAt: string;
}

export class InvitationLinkResponseDto implements InvitationLink {
  @ApiProperty({
    example: 'grace@example.com',
    description: 'The address invited: only its account can accept.',
  })
  email: string;

  @ApiProperty({ example: 'Freelance', description: 'Title of the board.' })
  boardTitle: string;

  @ApiProperty({
    example: 'ada@example.com',
    description: 'Address of the owner of the board.',
  })
  invitedBy: string;

  @ApiProperty({
    description: 'Already accepted: accepting again leads to the board.',
  })
  joined: boolean;
}

export class JoinedBoardResponseDto implements JoinedBoard {
  @ApiProperty({ format: 'uuid', description: 'The board joined.' })
  boardId: string;
}

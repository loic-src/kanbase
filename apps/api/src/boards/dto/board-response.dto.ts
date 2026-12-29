import { ApiProperty } from '@nestjs/swagger';
import {
  type Board,
  type BoardDetail,
  type BoardMember,
  BoardRole,
  type BoardVersion,
  Color,
} from '@kanbase/shared';
import { CardResponseDto } from '../../cards/dto/card-response.dto.js';
import { ChecklistItemResponseDto } from '../../checklist/dto/checklist-item-response.dto.js';
import { ListResponseDto } from '../../lists/dto/list-response.dto.js';

export class BoardMemberResponseDto implements BoardMember {
  @ApiProperty({ format: 'uuid', description: 'Id of the user.' })
  id: string;

  @ApiProperty({
    example: 'Ada',
    description: 'Empty for accounts created before names were asked.',
  })
  firstName: string;

  @ApiProperty({
    example: 'Lovelace',
    description: 'Empty for accounts created before names were asked.',
  })
  lastName: string;

  @ApiProperty({ example: 'ada@example.com', description: 'Their address.' })
  email: string;

  @ApiProperty({
    enum: BoardRole,
    description: 'The one owner of the board, or one of its editors.',
  })
  role: BoardRole;
}

export class BoardResponseDto implements Board {
  @ApiProperty({ format: 'uuid', description: 'Id of the board.' })
  id: string;

  @ApiProperty({ example: 'Freelance', description: 'Its title.' })
  title: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Showcase site for the studio: gallery, pricing, contact.',
    description: 'Plain text; null when there is none.',
  })
  description: string | null;

  @ApiProperty({ enum: Color, description: 'Its color, from the palette.' })
  color: Color;

  @ApiProperty({ format: 'date-time', description: 'When it was created.' })
  createdAt: string;

  @ApiProperty({
    enum: BoardRole,
    description: 'What the signed-in user is on this board.',
  })
  role: BoardRole;

  @ApiProperty({
    type: [BoardMemberResponseDto],
    description: 'The owner first, then the editors as they joined.',
  })
  members: BoardMemberResponseDto[];
}

export class BoardVersionResponseDto implements BoardVersion {
  @ApiProperty({
    example: 12,
    description: 'Raised by every change to the board or to what is in it.',
  })
  version: number;
}

class CardDetailDto extends CardResponseDto {
  @ApiProperty({
    type: [ChecklistItemResponseDto],
    description: 'Its checklist, sorted by position.',
  })
  checklist: ChecklistItemResponseDto[];
}

class ListDetailDto extends ListResponseDto {
  @ApiProperty({
    type: [CardDetailDto],
    description: 'Its cards, sorted by position, archived ones included.',
  })
  cards: CardDetailDto[];
}

export class BoardDetailResponseDto
  extends BoardResponseDto
  implements BoardDetail
{
  @ApiProperty({
    example: 12,
    description:
      'To compare with GET /boards/{id}/version: lower, this copy is out of date.',
  })
  version: number;

  @ApiProperty({
    description:
      'Whether someone else is on the board, or is invited to it: its version is then worth checking regularly.',
  })
  live: boolean;

  @ApiProperty({
    type: [ListDetailDto],
    description: 'Its lists, sorted by position.',
  })
  lists: ListDetailDto[];
}

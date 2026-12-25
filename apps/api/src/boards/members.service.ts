import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { type BoardMember, BoardRole } from '@kanbase/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { BoardsService } from './boards.service.js';

/** What the members of a board see of each other, and nothing more. */
const memberFields = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
} as const;

@Injectable()
export class MembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly boards: BoardsService,
  ) {}

  /** The owner first, then the editors as they joined. */
  async findAll(userId: string, boardId: string): Promise<BoardMember[]> {
    await this.boards.assertAccess(userId, boardId);
    const { user: owner, members } = await this.prisma.board.findUniqueOrThrow({
      where: { id: boardId },
      select: {
        user: { select: memberFields },
        members: {
          orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }],
          select: { user: { select: memberFields } },
        },
      },
    });
    return [
      { ...owner, role: BoardRole.OWNER },
      ...members.map(({ user }) => ({ ...user, role: BoardRole.EDITOR })),
    ];
  }

  /**
   * The owner removes an editor, or an editor leaves. What they created stays
   * on the board.
   */
  async remove(
    userId: string,
    boardId: string,
    memberId: string,
  ): Promise<void> {
    const ownerId = await this.boards.ownerOf(userId, boardId);
    if (userId !== ownerId && userId !== memberId)
      throw new ForbiddenException('Only the owner can do this');
    if (memberId === ownerId)
      throw new ForbiddenException('The owner cannot leave the board');
    const { count } = await this.prisma.boardMember.deleteMany({
      where: { boardId, userId: memberId },
    });
    if (count === 0) throw new NotFoundException('Member not found');
  }
}

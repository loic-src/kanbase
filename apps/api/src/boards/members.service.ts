import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { type BoardMember, BoardRole } from '@kanbase/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { accessibleBy, changeBoards } from './board-access.js';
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
    const board = await this.prisma.board.findFirst({
      where: { id: boardId, ...accessibleBy(userId) },
      select: {
        user: { select: memberFields },
        members: {
          orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }],
          select: { user: { select: memberFields } },
        },
      },
    });
    if (!board) throw new NotFoundException('Board not found');
    const { user: owner, members } = board;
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
    await this.prisma.$transaction(async (tx) => {
      await changeBoards(tx, boardId);
      // The invitation they joined with goes with them (cascade).
      const { count } = await tx.boardMember.deleteMany({
        where: { boardId, userId: memberId },
      });
      if (count === 0) throw new NotFoundException('Member not found');
      // So does one still waiting for their address, sent before they took
      // it: they could come back on their own.
      const { email } = await tx.user.findUniqueOrThrow({
        where: { id: memberId },
      });
      await tx.boardInvitation.deleteMany({ where: { boardId, email } });
    });
  }
}

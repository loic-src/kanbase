import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BoardRole,
  COLORS,
  DEFAULT_LOCALE,
  nextColor,
  type BoardVersion,
  type Color,
  type Locale,
} from '@kanbase/shared';
import type { Prisma } from '../generated/prisma/client.js';
import { cardAssignees, withAssigneeIds } from '../cards/card-assignees.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { accessibleBy, changeInBoards } from './board-access.js';
import { boardMembers, membersOf } from './board-members.js';
import { CreateBoardDto, UpdateBoardDto } from './dto/board.dto.js';

/** A new board's lists, named once in the user's language; the last is done. */
const DEFAULT_LISTS: Record<Locale, string[]> = {
  fr: ['À faire', 'En cours', 'Terminé'],
  en: ['To do', 'In progress', 'Done'],
};

/** What the API reads of a board, for asSeenBy(). */
const boardFields = {
  id: true,
  title: true,
  description: true,
  color: true,
  createdAt: true,
  ...boardMembers,
} as const;

/**
 * The board as this user sees it: their role on it, and its members, the
 * owner among them.
 */
function asSeenBy<T extends Parameters<typeof membersOf>[0]>(
  { user, members, ...board }: T,
  userId: string,
) {
  return {
    ...board,
    members: membersOf({ user, members }),
    role: user.id === userId ? BoardRole.OWNER : BoardRole.EDITOR,
  };
}

/** Lists, cards, checklist items: by position, ties broken by id. */
const byPosition = [{ position: 'asc' as const }, { id: 'asc' as const }];

@Injectable()
export class BoardsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string) {
    const boards = await this.prisma.board.findMany({
      where: accessibleBy(userId),
      select: boardFields,
      orderBy: { createdAt: 'asc' },
    });
    return boards.map((board) => asSeenBy(board, userId));
  }

  async create(
    userId: string,
    { title, description, locale = DEFAULT_LOCALE, color }: CreateBoardDto,
  ) {
    const board = await this.prisma.board.create({
      data: {
        userId,
        title,
        description,
        color: color ?? (await this.colorAfterNewest(userId)),
        lists: {
          create: DEFAULT_LISTS[locale].map((listTitle, index) => ({
            title: listTitle,
            position: index + 1,
            color: COLORS[index],
            done: index === DEFAULT_LISTS[locale].length - 1,
          })),
        },
      },
      select: boardFields,
    });
    return asSeenBy(board, userId);
  }

  /**
   * The color after the user's newest board's; turquoise for the first. Only
   * the boards they created: one shared with them does not count.
   */
  private async colorAfterNewest(userId: string): Promise<Color> {
    const newest = await this.prisma.board.findFirst({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { color: true },
    });
    return newest ? nextColor(newest.color) : 'TURQUOISE';
  }

  async findOne(userId: string, id: string) {
    const board = await this.prisma.board.findFirst({
      where: { id, ...accessibleBy(userId) },
      select: {
        ...boardFields,
        // Read before the lists: a change in between gives a version too old,
        // so one reload too many, never a change missed.
        version: true,
        _count: {
          select: {
            invitations: {
              where: { joinedId: null, expiresAt: { gt: new Date() } },
            },
          },
        },
        lists: {
          orderBy: byPosition,
          include: {
            cards: {
              orderBy: byPosition,
              include: {
                checklist: { orderBy: byPosition },
                ...cardAssignees,
              },
            },
          },
        },
      },
    });
    if (!board) throw new NotFoundException('Board not found');
    const { _count, ...detail } = board;
    return {
      ...asSeenBy(detail, userId),
      lists: detail.lists.map((list) => ({
        ...list,
        cards: list.cards.map(withAssigneeIds),
      })),
      live: detail.members.length + _count.invitations > 0,
    };
  }

  /** Cheap: asked every few seconds by each browser showing a shared board. */
  async version(userId: string, id: string): Promise<BoardVersion> {
    const board = await this.prisma.board.findFirst({
      where: { id, ...accessibleBy(userId) },
      select: { version: true },
    });
    if (!board) throw new NotFoundException('Board not found');
    return board;
  }

  async update(userId: string, id: string, data: UpdateBoardDto) {
    const board = await changeInBoards(
      this.prisma,
      async (db) => [await this.accessible(userId, id, db)],
      (tx) =>
        tx.board.update({
          where: { id, ...accessibleBy(userId) },
          data,
          select: boardFields,
        }),
    );
    return asSeenBy(board, userId);
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.assertOwner(userId, id);
    await this.prisma.board.delete({ where: { id } });
  }

  /**
   * The id itself, or 404 rather than 403: to anyone else, the board must look
   * nonexistent.
   */
  async accessible(
    userId: string,
    id: string,
    db: Prisma.TransactionClient,
  ): Promise<string> {
    const count = await db.board.count({
      where: { id, ...accessibleBy(userId) },
    });
    if (count === 0) throw new NotFoundException('Board not found');
    return id;
  }

  /** 403 for an editor, who knows the board exists; 404 for anyone else. */
  async assertOwner(userId: string, id: string): Promise<void> {
    if ((await this.ownerOf(userId, id)) !== userId)
      throw new ForbiddenException('Only the owner can do this');
  }

  /** The id of the board's owner, or 404 unless the user can open it. */
  async ownerOf(userId: string, id: string): Promise<string> {
    const board = await this.prisma.board.findFirst({
      where: { id, ...accessibleBy(userId) },
      select: { userId: true },
    });
    if (!board) throw new NotFoundException('Board not found');
    return board.userId;
  }
}

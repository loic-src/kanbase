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
  type Color,
  type Locale,
} from '@kanbase/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { accessibleBy } from './board-access.js';
import { CreateBoardDto, UpdateBoardDto } from './dto/board.dto.js';

/** A new board's lists, named once in the user's language. */
const DEFAULT_LISTS: Record<Locale, string[]> = {
  fr: ['À faire', 'En cours', 'Terminé'],
  en: ['To do', 'In progress', 'Done'],
};

/** What the API reads of a board: withRole() keeps userId internal. */
const boardFields = {
  id: true,
  userId: true,
  title: true,
  description: true,
  color: true,
  createdAt: true,
} as const;

/** The board as this user sees it: their role instead of the owner's id. */
function withRole<T extends { userId: string }>(
  { userId: ownerId, ...board }: T,
  userId: string,
) {
  return {
    ...board,
    role: ownerId === userId ? BoardRole.OWNER : BoardRole.EDITOR,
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
    return boards.map((board) => withRole(board, userId));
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
          })),
        },
      },
      select: boardFields,
    });
    return withRole(board, userId);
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
        lists: {
          orderBy: byPosition,
          include: {
            cards: {
              orderBy: byPosition,
              include: { checklist: { orderBy: byPosition } },
            },
          },
        },
      },
    });
    if (!board) throw new NotFoundException('Board not found');
    return withRole(board, userId);
  }

  async update(userId: string, id: string, data: UpdateBoardDto) {
    await this.assertAccess(userId, id);
    const board = await this.prisma.board.update({
      where: { id, ...accessibleBy(userId) },
      data,
      select: boardFields,
    });
    return withRole(board, userId);
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.assertOwner(userId, id);
    await this.prisma.board.delete({ where: { id } });
  }

  /** 404 rather than 403: to anyone else, the board must look nonexistent. */
  async assertAccess(userId: string, id: string): Promise<void> {
    const count = await this.prisma.board.count({
      where: { id, ...accessibleBy(userId) },
    });
    if (count === 0) throw new NotFoundException('Board not found');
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

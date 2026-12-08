import { Injectable, NotFoundException } from '@nestjs/common';
import { DEFAULT_LOCALE, type Locale } from '@kanbase/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateBoardDto, UpdateBoardDto } from './dto/board.dto.js';

/** A new board's lists, named once in the user's language. */
const DEFAULT_LISTS: Record<Locale, string[]> = {
  fr: ['À faire', 'En cours', 'Terminé'],
  en: ['To do', 'In progress', 'Done'],
};

/** Board fields exposed by the API (userId stays internal). */
const boardFields = {
  id: true,
  title: true,
  description: true,
  icon: true,
  createdAt: true,
} as const;

@Injectable()
export class BoardsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(userId: string) {
    return this.prisma.board.findMany({
      where: { userId },
      select: boardFields,
      orderBy: { createdAt: 'asc' },
    });
  }

  create(
    userId: string,
    { title, description, icon, locale = DEFAULT_LOCALE }: CreateBoardDto,
  ) {
    return this.prisma.board.create({
      data: {
        userId,
        title,
        description,
        icon,
        lists: {
          create: DEFAULT_LISTS[locale].map((listTitle, index) => ({
            title: listTitle,
            position: index + 1,
          })),
        },
      },
      select: boardFields,
    });
  }

  async findOne(userId: string, id: string) {
    const board = await this.prisma.board.findFirst({
      where: { id, userId },
      select: {
        ...boardFields,
        lists: {
          orderBy: { position: 'asc' },
          include: {
            cards: {
              orderBy: { position: 'asc' },
              include: { checklist: { orderBy: { position: 'asc' } } },
            },
          },
        },
      },
    });
    if (!board) throw new NotFoundException('Board not found');
    return board;
  }

  async update(userId: string, id: string, data: UpdateBoardDto) {
    await this.assertOwned(userId, id);
    return this.prisma.board.update({
      where: { id },
      data,
      select: boardFields,
    });
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.assertOwned(userId, id);
    await this.prisma.board.delete({ where: { id } });
  }

  /** 404 rather than 403: another user's board must look nonexistent. */
  async assertOwned(userId: string, id: string): Promise<void> {
    const count = await this.prisma.board.count({ where: { id, userId } });
    if (count === 0) throw new NotFoundException('Board not found');
  }
}

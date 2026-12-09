import { Injectable, NotFoundException } from '@nestjs/common';
import { nextColor } from '@kanbase/shared';
import { BoardsService } from '../boards/boards.service.js';
import { positionAfter } from '../common/position.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateListDto, UpdateListDto } from './dto/list.dto.js';

@Injectable()
export class ListsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly boards: BoardsService,
  ) {}

  async create(
    userId: string,
    { boardId, title, position, color }: CreateListDto,
  ) {
    await this.boards.assertOwned(userId, boardId);
    // The last list on the board, by position (ties broken by id).
    const last = await this.prisma.list.findFirst({
      where: { boardId },
      orderBy: [{ position: 'desc' }, { id: 'desc' }],
      select: { position: true, color: true },
    });
    return this.prisma.list.create({
      data: {
        boardId,
        title,
        position: position ?? positionAfter(last?.position ?? null),
        color: color ?? (last ? nextColor(last.color) : 'TURQUOISE'),
      },
    });
  }

  async update(userId: string, id: string, data: UpdateListDto) {
    await this.assertOwned(userId, id);
    return this.prisma.list.update({ where: { id }, data });
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.assertOwned(userId, id);
    await this.prisma.list.delete({ where: { id } });
  }

  /** 404 unless the list belongs to one of the user's boards. */
  async assertOwned(userId: string, id: string): Promise<void> {
    const count = await this.prisma.list.count({
      where: { id, board: { userId } },
    });
    if (count === 0) throw new NotFoundException('List not found');
  }
}

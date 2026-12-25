import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { nextColor } from '@kanbase/shared';
import { accessibleBy } from '../boards/board-access.js';
import { BoardsService } from '../boards/boards.service.js';
import { positionAfter } from '../common/position.js';
import { lockParent, makeRoom } from '../common/siblings.js';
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
    await this.boards.assertAccess(userId, boardId);
    return this.prisma.$transaction(async (tx) => {
      await lockParent(tx, 'list', boardId);
      // The last list on the board, by position (ties broken by id).
      const last = await tx.list.findFirst({
        where: { boardId },
        orderBy: [{ position: 'desc' }, { id: 'desc' }],
        select: { position: true, color: true },
      });
      const { id } = await tx.list.create({
        data: {
          boardId,
          title,
          position: position ?? positionAfter(last?.position ?? null),
          color: color ?? (last ? nextColor(last.color) : 'TURQUOISE'),
        },
      });
      if (position !== undefined) await makeRoom(tx, 'list', boardId, position);
      return tx.list.findUniqueOrThrow({ where: { id } });
    });
  }

  async update(userId: string, id: string, data: UpdateListDto) {
    await this.assertAccess(userId, id);
    const { position } = data;
    if (position === undefined)
      return this.prisma.list.update({
        where: { id, board: accessibleBy(userId) },
        data,
      });
    return this.prisma.$transaction(async (tx) => {
      const { boardId } = await tx.list.findUniqueOrThrow({ where: { id } });
      await lockParent(tx, 'list', boardId);
      await tx.list.update({
        where: { id, board: accessibleBy(userId) },
        data,
      });
      await makeRoom(tx, 'list', boardId, position);
      return tx.list.findUniqueOrThrow({ where: { id } });
    });
  }

  /**
   * With its cards. `onlyIfEmpty`: for a list deleted without asking, since
   * the user saw no card in it; one may have been added elsewhere.
   */
  async remove(userId: string, id: string, onlyIfEmpty = false): Promise<void> {
    await this.assertAccess(userId, id);
    await this.prisma.$transaction(async (tx) => {
      await lockParent(tx, 'card', id);
      if (onlyIfEmpty && (await tx.card.count({ where: { listId: id } })) > 0)
        throw new ConflictException('The list has cards');
      await tx.list.delete({ where: { id, board: accessibleBy(userId) } });
    });
  }

  /** 404 unless the list belongs to a board the user can open. */
  async assertAccess(userId: string, id: string): Promise<void> {
    const count = await this.prisma.list.count({
      where: { id, board: accessibleBy(userId) },
    });
    if (count === 0) throw new NotFoundException('List not found');
  }
}

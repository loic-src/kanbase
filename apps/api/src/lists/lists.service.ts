import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { nextColor } from '@kanbase/shared';
import { accessibleBy, changeInBoards } from '../boards/board-access.js';
import { BoardsService } from '../boards/boards.service.js';
import { positionAfter } from '../common/position.js';
import { makeRoom } from '../common/siblings.js';
import type { List, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateListDto, UpdateListDto } from './dto/list.dto.js';

@Injectable()
export class ListsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly boards: BoardsService,
  ) {}

  create(
    userId: string,
    { boardId, title, position, color }: CreateListDto,
  ): Promise<List> {
    return changeInBoards(
      this.prisma,
      async (db) => [await this.boards.accessible(userId, boardId, db)],
      async (tx) => {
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
        if (position !== undefined)
          await makeRoom(tx, 'list', boardId, position);
        return tx.list.findUniqueOrThrow({ where: { id } });
      },
    );
  }

  update(userId: string, id: string, data: UpdateListDto): Promise<List> {
    return changeInBoards(
      this.prisma,
      async (db) => [await this.boardOf(userId, id, db)],
      async (tx) => {
        const { boardId } = await tx.list.update({
          where: { id, board: accessibleBy(userId) },
          data,
        });
        if (data.position !== undefined)
          await makeRoom(tx, 'list', boardId, data.position);
        return tx.list.findUniqueOrThrow({ where: { id } });
      },
    );
  }

  /**
   * With its cards. `onlyIfEmpty`: for a list deleted without asking, since
   * the user saw no card in it; one may have been added elsewhere.
   */
  async remove(userId: string, id: string, onlyIfEmpty = false): Promise<void> {
    await changeInBoards(
      this.prisma,
      async (db) => [await this.boardOf(userId, id, db)],
      async (tx) => {
        if (onlyIfEmpty && (await tx.card.count({ where: { listId: id } })) > 0)
          throw new ConflictException('The list has cards');
        await tx.list.delete({ where: { id, board: accessibleBy(userId) } });
      },
    );
  }

  /** The list's board, or 404 unless the user can open it. */
  async boardOf(
    userId: string,
    id: string,
    db: Prisma.TransactionClient,
  ): Promise<string> {
    const list = await db.list.findFirst({
      where: { id, board: accessibleBy(userId) },
      select: { boardId: true },
    });
    if (!list) throw new NotFoundException('List not found');
    return list.boardId;
  }
}

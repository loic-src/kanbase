import { Injectable, NotFoundException } from '@nestjs/common';
import { accessibleBy, changeInBoards } from '../boards/board-access.js';
import { positionAfter } from '../common/position.js';
import { makeRoom } from '../common/siblings.js';
import { type Card, Prisma } from '../generated/prisma/client.js';
import { ListsService } from '../lists/lists.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCardDto, UpdateCardDto } from './dto/card.dto.js';

@Injectable()
export class CardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lists: ListsService,
  ) {}

  create(
    userId: string,
    { listId, title, position }: CreateCardDto,
  ): Promise<Card> {
    return changeInBoards(
      this.prisma,
      async (db) => [await this.lists.boardOf(userId, listId, db)],
      async (tx) => {
        const { id } = await tx.card.create({
          data: {
            listId,
            title,
            position: position ?? (await this.positionAtEnd(tx, listId)),
          },
        });
        if (position !== undefined)
          await makeRoom(tx, 'card', listId, position);
        return tx.card.findUniqueOrThrow({ where: { id } });
      },
    );
  }

  update(userId: string, id: string, request: UpdateCardDto): Promise<Card> {
    const { dueDate, description, ...data } = request;
    const target = data.listId;
    return changeInBoards(
      this.prisma,
      async (db) => {
        const boards = [await this.boardOf(userId, id, db)];
        if (target !== undefined)
          boards.push(await this.lists.boardOf(userId, target, db));
        return boards;
      },
      async (tx) => {
        const card = await tx.card.findUniqueOrThrow({ where: { id } });
        const listId = target ?? card.listId;
        const { position } = data;
        await tx.card.update({
          where: { id, list: { board: accessibleBy(userId) } },
          data: {
            ...data,
            ...(listId !== card.listId && {
              position: position ?? (await this.positionAtEnd(tx, listId)),
            }),
            ...(dueDate !== undefined && {
              dueDate: dueDate === null ? null : new Date(dueDate),
            }),
            // null clears the column (SQL NULL), not a JSON null.
            ...(description !== undefined && {
              description:
                description === null
                  ? Prisma.DbNull
                  : (description as unknown as Prisma.InputJsonObject),
            }),
          },
        });
        if (position !== undefined)
          await makeRoom(tx, 'card', listId, position);
        return tx.card.findUniqueOrThrow({ where: { id } });
      },
    );
  }

  async remove(userId: string, id: string): Promise<void> {
    await changeInBoards(
      this.prisma,
      async (db) => [await this.boardOf(userId, id, db)],
      (tx) =>
        tx.card.delete({
          where: { id, list: { board: accessibleBy(userId) } },
        }),
    );
  }

  /** The card's board, or 404 unless the user can open it. */
  async boardOf(
    userId: string,
    id: string,
    db: Prisma.TransactionClient,
  ): Promise<string> {
    const card = await db.card.findFirst({
      where: { id, list: { board: accessibleBy(userId) } },
      select: { list: { select: { boardId: true } } },
    });
    if (!card) throw new NotFoundException('Card not found');
    return card.list.boardId;
  }

  private async positionAtEnd(
    tx: Prisma.TransactionClient,
    listId: string,
  ): Promise<number> {
    const last = await tx.card.aggregate({
      where: { listId },
      _max: { position: true },
    });
    return positionAfter(last._max.position);
  }
}

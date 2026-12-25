import { Injectable, NotFoundException } from '@nestjs/common';
import { accessibleBy } from '../boards/board-access.js';
import { positionAfter } from '../common/position.js';
import { lockParent, makeRoom } from '../common/siblings.js';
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

  async create(userId: string, { listId, title, position }: CreateCardDto) {
    await this.lists.assertAccess(userId, listId);
    return this.prisma.$transaction(async (tx) => {
      await lockParent(tx, 'card', listId);
      const { id } = await tx.card.create({
        data: {
          listId,
          title,
          position: position ?? (await this.positionAtEnd(tx, listId)),
        },
      });
      if (position !== undefined) await makeRoom(tx, 'card', listId, position);
      return tx.card.findUniqueOrThrow({ where: { id } });
    });
  }

  async update(
    userId: string,
    id: string,
    request: UpdateCardDto,
  ): Promise<Card> {
    const { dueDate, description, ...data } = request;
    const card = await this.findAccessible(userId, id);

    const listId = data.listId ?? card.listId;
    const movesToAnotherList = listId !== card.listId;
    if (movesToAnotherList) await this.lists.assertAccess(userId, listId);

    const { position } = data;
    const updated = await this.prisma.$transaction(async (tx) => {
      if (movesToAnotherList || position !== undefined) {
        await lockParent(tx, 'card', card.listId, listId);
        const current = await tx.card.findUniqueOrThrow({ where: { id } });
        // Moved by another request meanwhile: the wrong lists are locked.
        if (current.listId !== card.listId) return null;
      }
      await tx.card.update({
        where: { id, list: { board: accessibleBy(userId) } },
        data: {
          ...data,
          ...(movesToAnotherList && {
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
      if (position !== undefined) await makeRoom(tx, 'card', listId, position);
      return tx.card.findUniqueOrThrow({ where: { id } });
    });
    return updated ?? this.update(userId, id, request);
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.findAccessible(userId, id);
    await this.prisma.card.delete({
      where: { id, list: { board: accessibleBy(userId) } },
    });
  }

  /** The card, or 404 unless it belongs to a board they can open. */
  async findAccessible(
    userId: string,
    id: string,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const card = await db.card.findFirst({
      where: { id, list: { board: accessibleBy(userId) } },
    });
    if (!card) throw new NotFoundException('Card not found');
    return card;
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

import { Injectable, NotFoundException } from '@nestjs/common';
import { accessibleBy, changeInBoards } from '../boards/board-access.js';
import { CardsService } from '../cards/cards.service.js';
import { positionAfter } from '../common/position.js';
import { makeRoom } from '../common/siblings.js';
import type { ChecklistItem, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CreateChecklistItemDto,
  UpdateChecklistItemDto,
} from './dto/checklist-item.dto.js';

@Injectable()
export class ChecklistService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cards: CardsService,
  ) {}

  create(
    userId: string,
    cardId: string,
    { text, position }: CreateChecklistItemDto,
  ): Promise<ChecklistItem> {
    return changeInBoards(
      this.prisma,
      async (db) => [await this.cards.boardOf(userId, cardId, db)],
      async (tx) => {
        const last = await tx.checklistItem.aggregate({
          where: { cardId },
          _max: { position: true },
        });
        const { id } = await tx.checklistItem.create({
          data: {
            cardId,
            text,
            position: position ?? positionAfter(last._max.position),
          },
        });
        if (position !== undefined)
          await makeRoom(tx, 'checklistItem', cardId, position);
        return tx.checklistItem.findUniqueOrThrow({ where: { id } });
      },
    );
  }

  update(
    userId: string,
    id: string,
    data: UpdateChecklistItemDto,
  ): Promise<ChecklistItem> {
    return changeInBoards(
      this.prisma,
      async (db) => [await this.boardOf(userId, id, db)],
      async (tx) => {
        const { cardId } = await tx.checklistItem.update({
          where: { id, card: { list: { board: accessibleBy(userId) } } },
          data,
        });
        if (data.position !== undefined)
          await makeRoom(tx, 'checklistItem', cardId, data.position);
        return tx.checklistItem.findUniqueOrThrow({ where: { id } });
      },
    );
  }

  async remove(userId: string, id: string): Promise<void> {
    await changeInBoards(
      this.prisma,
      async (db) => [await this.boardOf(userId, id, db)],
      (tx) =>
        tx.checklistItem.delete({
          where: { id, card: { list: { board: accessibleBy(userId) } } },
        }),
    );
  }

  /** The item's board, or 404 unless the user can open it. */
  private async boardOf(
    userId: string,
    id: string,
    db: Prisma.TransactionClient,
  ): Promise<string> {
    const item = await db.checklistItem.findFirst({
      where: { id, card: { list: { board: accessibleBy(userId) } } },
      select: { card: { select: { list: { select: { boardId: true } } } } },
    });
    if (!item) throw new NotFoundException('Checklist item not found');
    return item.card.list.boardId;
  }
}

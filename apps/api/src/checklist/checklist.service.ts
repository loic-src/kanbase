import { Injectable, NotFoundException } from '@nestjs/common';
import { accessibleBy } from '../boards/board-access.js';
import { CardsService } from '../cards/cards.service.js';
import { positionAfter } from '../common/position.js';
import { lockParent, makeRoom } from '../common/siblings.js';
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

  async create(
    userId: string,
    cardId: string,
    { text, position }: CreateChecklistItemDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await lockParent(tx, 'checklistItem', cardId);
      // Once locked, the card can no longer leave for another board.
      await this.cards.findAccessible(userId, cardId, tx);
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
    });
  }

  async update(userId: string, id: string, data: UpdateChecklistItemDto) {
    await this.assertAccess(userId, id);
    const { position } = data;
    if (position === undefined)
      return this.prisma.checklistItem.update({
        where: { id, card: { list: { board: accessibleBy(userId) } } },
        data,
      });
    return this.prisma.$transaction(async (tx) => {
      const { cardId } = await tx.checklistItem.findUniqueOrThrow({
        where: { id },
      });
      await lockParent(tx, 'checklistItem', cardId);
      await tx.checklistItem.update({
        where: { id, card: { list: { board: accessibleBy(userId) } } },
        data,
      });
      await makeRoom(tx, 'checklistItem', cardId, position);
      return tx.checklistItem.findUniqueOrThrow({ where: { id } });
    });
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.assertAccess(userId, id);
    await this.prisma.checklistItem.delete({
      where: { id, card: { list: { board: accessibleBy(userId) } } },
    });
  }

  /** 404 unless the item belongs to a board they can open. */
  private async assertAccess(userId: string, id: string): Promise<void> {
    const count = await this.prisma.checklistItem.count({
      where: { id, card: { list: { board: accessibleBy(userId) } } },
    });
    if (count === 0) throw new NotFoundException('Checklist item not found');
  }
}

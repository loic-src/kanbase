import { Injectable, NotFoundException } from '@nestjs/common';
import { CardsService } from '../cards/cards.service.js';
import { positionAfter } from '../common/position.js';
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
    await this.cards.findOwned(userId, cardId);
    if (position === undefined) {
      const last = await this.prisma.checklistItem.aggregate({
        where: { cardId },
        _max: { position: true },
      });
      position = positionAfter(last._max.position);
    }
    return this.prisma.checklistItem.create({
      data: { cardId, text, position },
    });
  }

  async update(userId: string, id: string, data: UpdateChecklistItemDto) {
    await this.assertOwned(userId, id);
    return this.prisma.checklistItem.update({ where: { id }, data });
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.assertOwned(userId, id);
    await this.prisma.checklistItem.delete({ where: { id } });
  }

  /** 404 unless the item belongs to one of the user's boards. */
  private async assertOwned(userId: string, id: string): Promise<void> {
    const count = await this.prisma.checklistItem.count({
      where: { id, card: { list: { board: { userId } } } },
    });
    if (count === 0) throw new NotFoundException('Checklist item not found');
  }
}

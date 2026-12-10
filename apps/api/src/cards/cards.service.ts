import { Injectable, NotFoundException } from '@nestjs/common';
import { positionAfter } from '../common/position.js';
import { Prisma } from '../generated/prisma/client.js';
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
    await this.lists.assertOwned(userId, listId);
    return this.prisma.card.create({
      data: {
        listId,
        title,
        position: position ?? (await this.positionAtEnd(listId)),
      },
    });
  }

  async update(
    userId: string,
    id: string,
    { dueDate, description, ...data }: UpdateCardDto,
  ) {
    const card = await this.findOwned(userId, id);

    const movesToAnotherList =
      data.listId !== undefined && data.listId !== card.listId;
    if (movesToAnotherList) {
      await this.lists.assertOwned(userId, data.listId!);
      data.position ??= await this.positionAtEnd(data.listId!);
    }

    return this.prisma.card.update({
      where: { id },
      data: {
        ...data,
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
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.findOwned(userId, id);
    await this.prisma.card.delete({ where: { id } });
  }

  /** The card, or 404 unless it belongs to one of the user's boards. */
  async findOwned(userId: string, id: string) {
    const card = await this.prisma.card.findFirst({
      where: { id, list: { board: { userId } } },
    });
    if (!card) throw new NotFoundException('Card not found');
    return card;
  }

  private async positionAtEnd(listId: string): Promise<number> {
    const last = await this.prisma.card.aggregate({
      where: { listId },
      _max: { position: true },
    });
    return positionAfter(last._max.position);
  }
}

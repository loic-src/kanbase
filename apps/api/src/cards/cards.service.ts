import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { accessibleBy, changeInBoards } from '../boards/board-access.js';
import { positionAfter } from '../common/position.js';
import { makeRoom } from '../common/siblings.js';
import { Prisma } from '../generated/prisma/client.js';
import { ListsService } from '../lists/lists.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { cardAssignees, withAssigneeIds } from './card-assignees.js';
import { CreateCardDto, UpdateCardDto } from './dto/card.dto.js';

/**
 * How far ahead the cards due are given. The web app shows 7 days, counted in
 * its own time zone: the rest is a margin.
 */
const DUE_WITHIN_MS = 9 * 24 * 60 * 60 * 1000;

/** Cards from several boards: the most urgent first, each with where it is. */
const AS_TASKS = {
  orderBy: [
    { dueDate: { sort: 'asc', nulls: 'last' } },
    { priority: { sort: 'desc', nulls: 'last' } },
    { id: 'asc' },
  ],
  select: {
    id: true,
    title: true,
    priority: true,
    dueDate: true,
    list: {
      select: {
        title: true,
        color: true,
        board: { select: { id: true, title: true, color: true } },
      },
    },
  },
} satisfies Prisma.CardFindManyArgs;

@Injectable()
export class CardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lists: ListsService,
  ) {}

  due(userId: string) {
    return this.prisma.card.findMany({
      where: {
        archived: false,
        dueDate: { lte: new Date(Date.now() + DUE_WITHIN_MS) },
        list: { done: false, board: accessibleBy(userId) },
        OR: [{ assignees: { none: {} } }, { assignees: { some: { userId } } }],
      },
      ...AS_TASKS,
    });
  }

  mine(userId: string) {
    return this.prisma.card.findMany({
      where: {
        archived: false,
        list: { done: false, board: accessibleBy(userId) },
        OR: [
          { list: { board: { members: { none: {} } } } },
          { assignees: { some: { userId } } },
        ],
      },
      ...AS_TASKS,
    });
  }

  create(userId: string, { listId, title, position }: CreateCardDto) {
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
        return this.read(tx, id);
      },
    );
  }

  update(userId: string, id: string, request: UpdateCardDto) {
    const { dueDate, description, assigneeIds, ...data } = request;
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
        if (assigneeIds || target)
          await this.assign(tx, id, listId, assigneeIds);
        if (position !== undefined)
          await makeRoom(tx, 'card', listId, position);
        return this.read(tx, id);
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

  private async read(tx: Prisma.TransactionClient, id: string) {
    return withAssigneeIds(
      await tx.card.findUniqueOrThrow({
        where: { id },
        include: cardAssignees,
      }),
    );
  }

  /**
   * Replaces the people a card is assigned to, 400 if one is not on the board
   * of this list; without new ones, takes off those who are not on it.
   */
  private async assign(
    tx: Prisma.TransactionClient,
    cardId: string,
    listId: string,
    ids?: string[],
  ): Promise<void> {
    const onBoard = {
      OR: [
        { boards: { some: { lists: { some: { id: listId } } } } },
        {
          memberships: { some: { board: { lists: { some: { id: listId } } } } },
        },
      ],
    } satisfies Prisma.UserWhereInput;
    if (!ids) {
      await tx.cardAssignee.deleteMany({
        where: { cardId, user: { NOT: onBoard } },
      });
      return;
    }
    const known = await tx.user.count({
      where: { id: { in: ids }, ...onBoard },
    });
    if (known < ids.length)
      throw new BadRequestException('assigneeIds must all be on the board');
    await tx.cardAssignee.deleteMany({ where: { cardId } });
    await tx.cardAssignee.createMany({
      data: ids.map((userId) => ({ cardId, userId })),
    });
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

import {
  BadRequestException,
  type HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  InvitationLink,
  JoinedBoard,
  ReceivedInvitation,
} from '@kanbase/shared';
import { hashToken } from '../auth/link-token.js';
import { lockSignedInUser } from '../auth/lock-user.js';
import {
  accessibleBy,
  changeBoards,
  changeInBoards,
} from '../boards/board-access.js';
import type { Prisma, User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { refusal } from './invitation-refusal.js';

const boardShown = {
  select: { title: true, user: { select: { email: true } } },
} as const;

/** Not accepted nor expired. */
const open = () => ({ joinedId: null, expiresAt: { gt: new Date() } });

const linkOver = () =>
  new BadRequestException('This invitation is no longer valid');
const notFound = () => new NotFoundException('Invitation not found');

/**
 * The invited person's side. Two ways in: the emailed link, which proves the
 * address was read, and the list of those received, for an address already
 * confirmed. Without that, signing up with someone else's address would be
 * enough to open the boards they are invited to.
 */
@Injectable()
export class InvitationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Those sent to the user's confirmed address, latest first. */
  async received(user: User): Promise<ReceivedInvitation[]> {
    if (!user.emailVerifiedAt) return [];
    const invitations = await this.prisma.boardInvitation.findMany({
      where: {
        ...open(),
        email: user.email,
        // Invited before the user took this address: nothing to join.
        board: { NOT: accessibleBy(user.id) },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      include: { board: boardShown },
    });
    return invitations.map(({ id, expiresAt, board }) => ({
      id,
      boardTitle: board.title,
      invitedBy: board.user.email,
      expiresAt: expiresAt.toISOString(),
    }));
  }

  accept(user: User, id: string): Promise<JoinedBoard> {
    return this.join(user, { id }, false);
  }

  async decline(user: User, id: string): Promise<void> {
    if (!user.emailVerifiedAt) throw notFound();
    await this.discard({ id, email: user.email }, notFound);
  }

  /** What the link's page shows, to anyone who holds the link. */
  async readLink(token: string): Promise<InvitationLink> {
    const invitation = await this.prisma.boardInvitation.findFirst({
      where: {
        tokenHash: hashToken(token),
        OR: [open(), { joinedId: { not: null } }],
      },
      include: { board: boardShown },
    });
    if (!invitation) throw linkOver();
    const { email, board, joinedId } = invitation;
    return {
      email,
      boardTitle: board.title,
      invitedBy: board.user.email,
      joined: joinedId !== null,
    };
  }

  /** Also confirms the account's address: the link was read there. */
  acceptLink(user: User, token: string): Promise<JoinedBoard> {
    return this.join(user, { tokenHash: hashToken(token) }, true);
  }

  /** No account needed: whoever holds the link reads that mailbox. */
  async declineLink(token: string): Promise<void> {
    await this.discard({ tokenHash: hashToken(token) }, linkOver);
  }

  /** Declining never touches an invitation already accepted. */
  private async discard(
    which: Prisma.BoardInvitationWhereInput,
    over: () => HttpException,
  ): Promise<void> {
    const where = { ...which, ...open() };
    await changeInBoards(
      this.prisma,
      async (db) => {
        const invitation = await db.boardInvitation.findFirst({ where });
        if (!invitation) throw over();
        return [invitation.boardId];
      },
      (tx) => tx.boardInvitation.deleteMany({ where }),
    );
  }

  /**
   * Makes the user an editor. Accepting again leads to the board, as long as
   * they are on it: the invitation goes when they leave.
   */
  private async join(
    user: User,
    where: Prisma.BoardInvitationWhereUniqueInput,
    byLink: boolean,
  ): Promise<JoinedBoard> {
    const over: () => HttpException = byLink ? linkOver : notFound;
    const found = await this.prisma.boardInvitation.findUnique({ where });
    if (!found) throw over();
    const { boardId } = found;

    return this.prisma.$transaction(async (tx) => {
      const current = await lockSignedInUser(tx, user);
      await changeBoards(tx, boardId);
      // Again, now that nothing else can cancel or accept it.
      const invitation = await tx.boardInvitation.findUnique({
        where,
        include: { board: true },
      });
      if (!invitation) throw over();
      const { id, joinedId } = invitation;
      if (joinedId === current.id) return { boardId };
      if (joinedId === null && invitation.expiresAt <= new Date()) throw over();
      if (joinedId !== null || invitation.email !== current.email)
        throw byLink ? refusal('OTHER_ADDRESS') : over();
      if (!current.emailVerifiedAt) {
        if (!byLink) throw over();
        await tx.user.update({
          where: { id: current.id },
          data: { emailVerifiedAt: new Date() },
        });
      }
      // They took the invited address since. The owner is never an editor.
      if (invitation.board.userId === current.id) {
        await tx.boardInvitation.delete({ where: { id } });
        return { boardId };
      }
      const member = { boardId, userId: current.id };
      await tx.boardMember.upsert({
        where: { boardId_userId: member },
        create: member,
        update: {},
      });
      await tx.boardInvitation.update({
        where: { id },
        data: { joinedId: current.id },
      });
      return { boardId };
    });
  }
}

import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BOARD_PEOPLE_MAX, type Locale } from '@kanbase/shared';
import { linkTo, newLinkToken } from '../auth/link-token.js';
import { RequestLimit } from '../auth/request-limit.js';
import { changeBoards } from '../boards/board-access.js';
import { BoardsService } from '../boards/boards.service.js';
import { Env } from '../config/env.js';
import type { BoardInvitation, User } from '../generated/prisma/client.js';
import { Mailer, MailTimeout } from '../mail/mailer.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { invitationEmail } from './invitation-email.js';
import { refusal } from './invitation-refusal.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const LINK_TTL_MS = 7 * DAY_MS;
const EMAILS_PER_DAY = 20;
/**
 * Fewer than in all: nobody should get twenty from the same person. Enough to
 * share several boards with someone on the same day.
 */
const EMAILS_PER_DAY_AND_ADDRESS = 10;

/** Invitation fields exposed by the API (never the token's hash). */
const invitationFields = {
  id: true,
  email: true,
  createdAt: true,
  expiresAt: true,
} as const;

/** The owner's side: who they invited to a board. */
@Injectable()
export class BoardInvitationsService {
  private readonly logger = new Logger(BoardInvitationsService.name);
  private readonly perAccount = new RequestLimit(EMAILS_PER_DAY, DAY_MS);
  private readonly perAddress = new RequestLimit(
    EMAILS_PER_DAY_AND_ADDRESS,
    DAY_MS,
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly boards: BoardsService,
    private readonly mailer: Mailer,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Those not accepted yet, expired ones included. */
  async findAll(user: User, boardId: string) {
    await this.boards.assertOwner(user.id, boardId);
    return this.prisma.boardInvitation.findMany({
      where: { boardId, joinedId: null },
      select: invitationFields,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  /**
   * Invites an address, whether or not it has an account: nothing here looks
   * for one, so that no answer tells. Returns the seconds to wait when too
   * many emails were sent, else the invitation.
   */
  async invite(user: User, boardId: string, email: string, locale: Locale) {
    await this.boards.assertOwner(user.id, boardId);
    return this.limited(user, email, async () => {
      const { token, row } = newLinkToken(LINK_TTL_MS);
      const stored = await this.prisma.$transaction(async (tx) => {
        await changeBoards(tx, boardId);
        const isMember = await tx.board.count({
          where: {
            id: boardId,
            OR: [
              { user: { email } },
              { members: { some: { user: { email } } } },
            ],
          },
        });
        if (isMember > 0) throw refusal('ALREADY_MEMBER');
        const waiting = { boardId, joinedId: null };
        if (await tx.boardInvitation.count({ where: { ...waiting, email } }))
          throw refusal('ALREADY_INVITED');
        const people =
          1 +
          (await tx.boardMember.count({ where: { boardId } })) +
          (await tx.boardInvitation.count({ where: waiting }));
        if (people >= BOARD_PEOPLE_MAX) throw refusal('BOARD_FULL');
        // Accepted by an editor who has changed address since.
        const replaced = await tx.boardInvitation.findFirst({
          where: { boardId, email },
        });
        if (replaced)
          await tx.boardInvitation.delete({ where: { id: replaced.id } });
        const invitation = await tx.boardInvitation.create({
          data: { boardId, email, ...row },
          select: invitationFields,
        });
        return { invitation, replaced };
      });
      try {
        await this.send(user, email, locale, token);
      } catch (error) {
        await this.undoInvite(boardId, row.tokenHash, stored.replaced);
        throw error;
      }
      return stored.invitation;
    });
  }

  /**
   * Sends a new link, which replaces the previous one, for 7 more days.
   * Returns the seconds to wait when too many emails were sent, else the
   * invitation.
   */
  async resend(user: User, boardId: string, id: string, locale: Locale) {
    await this.boards.assertOwner(user.id, boardId);
    const waiting = { id, boardId, joinedId: null };
    const found = await this.prisma.boardInvitation.findFirst({
      where: waiting,
    });
    if (!found) throw new NotFoundException('Invitation not found');
    const { email } = found;
    return this.limited(user, email, async () => {
      const { token, row } = newLinkToken(LINK_TTL_MS);
      // Stored once it has left: until then, the previous link is the one
      // the person has.
      await this.send(user, email, locale, token);
      return this.prisma.$transaction(async (tx) => {
        await changeBoards(tx, boardId);
        return tx.boardInvitation.update({
          where: waiting,
          data: row,
          select: invitationFields,
        });
      });
    });
  }

  /** The link stops working. One already accepted is no longer here: 404. */
  async cancel(user: User, boardId: string, id: string): Promise<void> {
    await this.boards.assertOwner(user.id, boardId);
    await this.prisma.$transaction(async (tx) => {
      await changeBoards(tx, boardId);
      const { count } = await tx.boardInvitation.deleteMany({
        where: { id, boardId, joinedId: null },
      });
      if (count === 0) throw new NotFoundException('Invitation not found');
    });
  }

  /** Leaves the board as it was before an invitation that was not sent. */
  private async undoInvite(
    boardId: string,
    tokenHash: string,
    replaced: BoardInvitation | null,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await changeBoards(tx, boardId);
      await tx.boardInvitation.deleteMany({ where: { tokenHash } });
      if (!replaced?.joinedId) return;
      const { joinedId, email } = replaced;
      const stillThere = await tx.boardMember.count({
        where: { boardId, userId: joinedId },
      });
      const invitedSince = await tx.boardInvitation.count({
        where: { boardId, email },
      });
      if (stillThere > 0 && invitedSince === 0)
        await tx.boardInvitation.create({ data: replaced });
    });
  }

  /**
   * Runs what sends an email to an address, unless too many were sent today:
   * then returns the seconds to wait. What fails does not count.
   */
  private async limited<T>(
    user: User,
    email: string,
    send: () => Promise<T>,
  ): Promise<T | number> {
    if (!user.emailVerifiedAt) throw refusal('EMAIL_NOT_CONFIRMED');
    if (!this.mailer.available)
      throw new ServiceUnavailableException('Emails are not set up');
    const wait = this.perAccount.take(user.id);
    if (wait !== null) return wait;
    const pair = `${user.id} ${email}`;
    const waitForAddress = this.perAddress.take(pair);
    if (waitForAddress !== null) {
      this.perAccount.giveBack(user.id);
      return waitForAddress;
    }
    try {
      return await send();
    } catch (error) {
      this.perAccount.giveBack(user.id);
      this.perAddress.giveBack(pair);
      throw error;
    }
  }

  /** Sends the link; throws a 503 if it cannot leave. */
  private async send(
    user: User,
    email: string,
    locale: Locale,
    token: string,
  ): Promise<void> {
    try {
      const origin = this.config.get('CORS_ORIGIN', { infer: true });
      const link = linkTo(origin, '/invitation', token);
      await this.mailer.send(invitationEmail(email, locale, user.email, link));
    } catch (error) {
      // Neither the address nor the link: this is logged.
      this.logger.error(
        `Invitation email: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      // It may still arrive: its link must work, and it counts.
      if (error instanceof MailTimeout) return;
      throw new ServiceUnavailableException('The email could not be sent');
    }
  }
}

import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Locale } from '@kanbase/shared';
import { Env } from '../config/env.js';
import type { User } from '../generated/prisma/client.js';
import { Mailer, MailTimeout } from '../mail/mailer.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashPassword } from './auth.service.js';
import { hashToken, linkTo, newLinkToken } from './link-token.js';
import { lockUser } from './lock-user.js';
import { passwordResetEmail } from './password-reset-email.js';
import { RequestLimit } from './request-limit.js';

const HOUR_MS = 60 * 60 * 1000;
const LINK_TTL_MS = HOUR_MS;
const EMAILS_PER_HOUR = 3;

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);
  private readonly perEmail = new RequestLimit(EMAILS_PER_HOUR, HOUR_MS);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: Mailer,
    private readonly config: ConfigService<Env, true>,
  ) {}

  get available(): boolean {
    return this.mailer.available;
  }

  /**
   * After a new password canceled the links already sent: whoever changed it
   * must not have used up the emails the owner needs to come back.
   */
  countAfresh(email: string): void {
    this.perEmail.reset(email);
  }

  /**
   * Emails a link, if the address has an account and has not had too many.
   * Never throws nor tells what happened: it runs after the answer, which
   * must not depend on it.
   */
  async sendLink(email: string, locale: Locale): Promise<void> {
    if (this.perEmail.take(email) !== null) return;
    try {
      await this.deliver(email, locale);
    } catch (error) {
      this.perEmail.giveBack(email);
      this.logger.error(
        `Password reset email not sent: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    }
  }

  /** If the email cannot leave, the previous link works again. */
  private async deliver(email: string, locale: Locale): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return;
    const userId = user.id;
    const { token, row } = newLinkToken(LINK_TTL_MS);
    const stored = await this.prisma.$transaction(async (tx) => {
      // Replaced meanwhile: the old address must not get a working link.
      if ((await lockUser(tx, userId)).email !== email) return null;
      const before = await tx.passwordResetToken.findUnique({
        where: { userId },
      });
      await tx.passwordResetToken.upsert({
        where: { userId },
        create: { userId, ...row },
        update: row,
      });
      return { before };
    });
    if (!stored) return;
    try {
      const origin = this.config.get('CORS_ORIGIN', { infer: true });
      const url = linkTo(origin, '/reset-password', token);
      await this.mailer.send(passwordResetEmail(email, locale, url));
    } catch (error) {
      // It may still arrive: its link must work, and it counts.
      if (error instanceof MailTimeout) {
        this.logger.error(`Password reset email: ${error.message}`);
        return;
      }
      // Its own row only: another request may have replaced it since.
      const own = { userId, tokenHash: row.tokenHash };
      if (stored.before)
        await this.prisma.passwordResetToken.updateMany({
          where: own,
          data: stored.before,
        });
      else await this.prisma.passwordResetToken.deleteMany({ where: own });
      throw error;
    }
  }

  /** Sets the password, uses up the link and closes every open session. */
  async reset(token: string, password: string): Promise<User> {
    const valid = {
      tokenHash: hashToken(token),
      expiresAt: { gt: new Date() },
    };
    const refused = () =>
      new BadRequestException('This link has expired or was already used');

    // Before hashing, which is slow on purpose.
    const pending = await this.prisma.passwordResetToken.findFirst({
      where: valid,
    });
    if (!pending) throw refused();
    const passwordHash = await hashPassword(password);

    return this.prisma.$transaction(async (tx) => {
      const { email } = await lockUser(tx, pending.userId);
      // Deleting decides: of two simultaneous requests, one finds the row.
      const { count } = await tx.passwordResetToken.deleteMany({
        where: valid,
      });
      if (count === 0) throw refused();
      // A change of email under way may be what the owner is defending from.
      await tx.emailConfirmation.deleteMany({
        where: { userId: pending.userId, email: { not: email } },
      });
      return tx.user.update({
        where: { id: pending.userId },
        data: {
          passwordHash,
          sessionVersion: { increment: 1 },
          // The link was read at the account's address: a change of address
          // would have canceled it.
          emailVerifiedAt: new Date(),
        },
      });
    });
  }
}

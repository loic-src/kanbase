import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Locale } from '@kanbase/shared';
import { Env } from '../config/env.js';
import type { User } from '../generated/prisma/client.js';
import { Mailer } from '../mail/mailer.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashPassword } from './auth.service.js';
import { passwordResetEmail } from './password-reset-email.js';
import { RequestLimit } from './request-limit.js';

const HOUR_MS = 60 * 60 * 1000;
const LINK_TTL_MS = HOUR_MS;
const EMAILS_PER_HOUR = 3;

// No slow hash needed: the token is random, there is nothing to guess.
const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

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
   * Emails a link, if the address has an account and has not had too many.
   * Never throws nor tells what happened: it runs after the answer, which
   * must not depend on it.
   */
  async sendLink(email: string, locale: Locale): Promise<void> {
    if (this.perEmail.take(email) !== null) return;
    try {
      const user = await this.prisma.user.findUnique({ where: { email } });
      if (!user) return;
      const token = randomBytes(32).toString('base64url');
      const link = {
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + LINK_TTL_MS),
      };
      await this.prisma.passwordResetToken.upsert({
        where: { userId: user.id },
        create: { userId: user.id, ...link },
        update: link,
      });
      // After the #, the token reaches no server, so no access log.
      const origin = this.config.get('CORS_ORIGIN', { infer: true });
      const url = new URL(`/reset-password#token=${token}`, origin).href;
      await this.mailer.send(passwordResetEmail(email, locale, url));
    } catch (error) {
      this.logger.error(
        `Password reset email not sent: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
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
      // Deleting decides: of two simultaneous requests, one finds the row.
      const { count } = await tx.passwordResetToken.deleteMany({
        where: valid,
      });
      if (count === 0) throw refused();
      return tx.user.update({
        where: { id: pending.userId },
        data: { passwordHash, sessionVersion: { increment: 1 } },
      });
    });
  }
}

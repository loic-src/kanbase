import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Locale } from '@kanbase/shared';
import { Env } from '../config/env.js';
import {
  type EmailConfirmation,
  Prisma,
  type User,
} from '../generated/prisma/client.js';
import { Mailer } from '../mail/mailer.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  changeWarningEmail,
  confirmationEmail,
  welcomeEmail,
} from './email-confirmation-email.js';
import { hashToken, linkTo, newLinkToken } from './link-token.js';
import { RequestLimit } from './request-limit.js';

const HOUR_MS = 60 * 60 * 1000;
const LINK_TTL_MS = 24 * HOUR_MS;
const WELCOMES_PER_HOUR_AND_IP = 10;
const LINKS_PER_HOUR_AND_ACCOUNT = 3;

const reason = (error: unknown) =>
  error instanceof Error ? error.message : 'unknown error';

@Injectable()
export class EmailConfirmationService {
  private readonly logger = new Logger(EmailConfirmationService.name);
  private readonly perIp = new RequestLimit(WELCOMES_PER_HOUR_AND_IP, HOUR_MS);
  private readonly perAccount = new RequestLimit(
    LINKS_PER_HOUR_AND_ACCOUNT,
    HOUR_MS,
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: Mailer,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /**
   * After a sign-up. Never throws: the account exists, and the app offers to
   * send the link again. Past the limit, the account is created all the same:
   * creating many must not use up the emails we can send in a day.
   */
  async welcome(user: User, locale: Locale, ip: string): Promise<void> {
    if (!this.mailer.available || this.perIp.take(ip) !== null) return;
    await this.tryToSend(user.id, user.email, locale, welcomeEmail);
  }

  /** After an address never confirmed was replaced. Never throws, as above. */
  async addressChanged(user: User, locale: Locale): Promise<void> {
    if (!this.mailer.available || this.perAccount.take(user.id) !== null)
      return;
    await this.tryToSend(user.id, user.email, locale, confirmationEmail);
  }

  /** The address waiting to replace the account's, if any. */
  async pendingEmail(user: User): Promise<string | null> {
    // An address never confirmed is replaced at once: nothing waits.
    if (!user.emailVerifiedAt) return null;
    const pending = await this.prisma.emailConfirmation.findFirst({
      where: {
        userId: user.id,
        email: { not: user.email },
        expiresAt: { gt: new Date() },
      },
    });
    return pending?.email ?? null;
  }

  /**
   * Sends a link to the new address, which replaces the current one once
   * confirmed, and warns the current one. Refused, it leaves everything as it
   * was. Returns the seconds to wait when too many were asked for, else null.
   */
  async askForChange(
    user: User,
    email: string,
    locale: Locale,
  ): Promise<number | null> {
    // Checked again by `confirm`: the address is not reserved until then.
    if (await this.prisma.user.findUnique({ where: { email } }))
      throw new ConflictException('Email already registered');
    const before = await this.prisma.emailConfirmation.findUnique({
      where: { userId: user.id },
    });
    const wait = await this.sendLink(user.id, email, locale, before);
    if (wait === null) void this.warn(user.email, locale);
    return wait;
  }

  /** Forgets the address waiting to replace the account's. */
  async cancelChange(user: User): Promise<void> {
    await this.prisma.emailConfirmation.deleteMany({
      where: { userId: user.id, email: { not: user.email } },
    });
  }

  /**
   * Sends a new link, which replaces the previous one. Returns the seconds to
   * wait when too many were asked for, else null.
   */
  async sendAgain(user: User, locale: Locale): Promise<number | null> {
    const email = user.emailVerifiedAt
      ? await this.pendingEmail(user)
      : user.email;
    // Confirmed since, on another device: nothing left to ask.
    if (email === null) return null;
    return this.sendLink(user.id, email, locale);
  }

  /**
   * Confirms the address the link was sent to, which becomes the account's if
   * it was waiting to, and returns it.
   */
  async confirm(token: string): Promise<string> {
    const valid = {
      tokenHash: hashToken(token),
      expiresAt: { gt: new Date() },
    };
    const refused = () =>
      new BadRequestException('This link has expired or was replaced');

    const link = await this.prisma.emailConfirmation.findFirst({
      where: valid,
      include: { user: true },
    });
    if (!link) throw refused();
    const { userId, email } = link;
    try {
      await this.prisma.$transaction(async (tx) => {
        // Sent to the address about to be replaced.
        if (email !== link.user.email)
          await tx.passwordResetToken.deleteMany({ where: { userId } });
        // Locks the row: a change canceled at the same moment stays canceled.
        const { count: kept } = await tx.emailConfirmation.updateMany({
          where: valid,
          data: { email },
        });
        const { count: confirmed } = await tx.user.updateMany({
          where: {
            id: userId,
            // Only a confirmed address is replaced by a link.
            OR: [{ email }, { emailVerifiedAt: { not: null } }],
          },
          data: { email, emailVerifiedAt: new Date() },
        });
        if (kept === 0 || confirmed === 0) throw refused();
      });
    } catch (error) {
      // Another account took the address since.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw refused();
      throw error;
    }
    return email;
  }

  /**
   * Sends a link asked for, within the limit: returns the seconds to wait
   * past it. When the email cannot leave, throws and puts back `before`.
   */
  private async sendLink(
    userId: string,
    email: string,
    locale: Locale,
    before?: EmailConfirmation | null,
  ): Promise<number | null> {
    if (!this.mailer.available)
      throw new ServiceUnavailableException('Emails are not set up');
    const wait = this.perAccount.take(userId);
    if (wait !== null) return wait;
    if (await this.tryToSend(userId, email, locale, confirmationEmail))
      return null;
    if (before)
      await this.prisma.emailConfirmation.updateMany({
        where: { userId },
        data: before,
      });
    else if (before === null)
      await this.prisma.emailConfirmation.deleteMany({ where: { userId } });
    throw new ServiceUnavailableException('The email could not be sent');
  }

  /** Never throws: the change waits for its confirmation all the same. */
  private async warn(email: string, locale: Locale): Promise<void> {
    try {
      const origin = this.config.get('CORS_ORIGIN', { infer: true });
      const url = new URL('/forgot-password', origin).href;
      await this.mailer.send(changeWarningEmail(email, locale, url));
    } catch (error) {
      this.logger.error(`Change of email: warning not sent: ${reason(error)}`);
    }
  }

  /** Whether the email left; a failure is logged, without the address. */
  private async tryToSend(
    userId: string,
    email: string,
    locale: Locale,
    write: typeof welcomeEmail,
  ): Promise<boolean> {
    try {
      const { token, row } = newLinkToken(LINK_TTL_MS);
      await this.prisma.emailConfirmation.upsert({
        where: { userId },
        create: { userId, email, ...row },
        update: { email, ...row },
      });
      const origin = this.config.get('CORS_ORIGIN', { infer: true });
      await this.mailer.send(
        write(email, locale, linkTo(origin, '/confirm-email', token)),
      );
      return true;
    } catch (error) {
      this.logger.error(`Confirmation email not sent: ${reason(error)}`);
      return false;
    }
  }
}

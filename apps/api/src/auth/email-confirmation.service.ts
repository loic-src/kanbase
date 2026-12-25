import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Locale } from '@kanbase/shared';
import { Env } from '../config/env.js';
import { Prisma, type User } from '../generated/prisma/client.js';
import { Mailer, MailTimeout } from '../mail/mailer.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  changeWarningEmail,
  confirmationEmail,
  welcomeEmail,
} from './email-confirmation-email.js';
import { hashToken, linkTo, newLinkToken } from './link-token.js';
import { lockSignedInUser, lockUser } from './lock-user.js';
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
    await this.tryToSend(user, locale, welcomeEmail);
  }

  /** After an address never confirmed was replaced. Never throws, as above. */
  async addressChanged(user: User, locale: Locale): Promise<void> {
    if (!this.mailer.available || this.perAccount.take(user.id) !== null)
      return;
    await this.tryToSend(user, locale, confirmationEmail);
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
   * Warns the current address, then sends a link to the new one, which
   * replaces it once confirmed. Refused, it leaves everything as it was.
   * Returns the seconds to wait when too many were asked for, else null.
   */
  async askForChange(
    user: User,
    email: string,
    locale: Locale,
  ): Promise<number | null> {
    // Checked again by `confirm`: the address is not reserved until then.
    if (await this.prisma.user.findUnique({ where: { email } }))
      throw new ConflictException('Email already registered');
    this.checkAvailable();
    const wait = this.perAccount.take(user.id);
    if (wait !== null) return wait;
    // First, and required: it is all the owner has to stop an intruder.
    try {
      await this.warn(user.email, locale);
    } catch (error) {
      if (!(error instanceof MailTimeout)) this.perAccount.giveBack(user.id);
      throw this.notSent(error);
    }
    // Counted from here on, even if the link fails: the warning has left, and
    // failing on purpose must not flood the current address.
    let sent: boolean;
    try {
      sent = await this.deliver(user, email, locale, confirmationEmail);
    } catch (error) {
      throw this.notSent(error);
    }
    // The current address was replaced meanwhile, and that one not warned.
    if (!sent) throw new ServiceUnavailableException('Ask for it again');
    return null;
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
    const owner = await this.prisma.user.findUnique({ where: { email } });
    // Its link was opened a moment ago.
    if (owner?.id === user.id && email !== user.email) return null;
    if (owner && owner.id !== user.id) {
      // This address only: another may have been asked for meanwhile.
      await this.prisma.emailConfirmation.deleteMany({
        where: { userId: user.id, email },
      });
      throw new ConflictException('Email already registered');
    }
    this.checkAvailable();
    const wait = this.perAccount.take(user.id);
    if (wait !== null) return wait;
    try {
      const sent = await this.deliver(user, email, locale, confirmationEmail, {
        again: true,
      });
      if (!sent) this.perAccount.giveBack(user.id);
    } catch (error) {
      this.perAccount.giveBack(user.id);
      throw this.notSent(error);
    }
    return null;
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
        await lockUser(tx, userId);
        // Sent to the address about to be replaced.
        if (email !== link.user.email)
          await tx.passwordResetToken.deleteMany({ where: { userId } });
        // Again, now that nothing else can cancel it.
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

  private checkAvailable(): void {
    if (!this.mailer.available)
      throw new ServiceUnavailableException('Emails are not set up');
  }

  /** What to answer when an email did not leave; logged without the address. */
  private notSent(error: unknown): Error {
    if (error instanceof UnauthorizedException) return error;
    this.logger.error(`Confirmation email not sent: ${reason(error)}`);
    return new ServiceUnavailableException('The email could not be sent');
  }

  private async warn(email: string, locale: Locale): Promise<void> {
    const origin = this.config.get('CORS_ORIGIN', { infer: true });
    const url = new URL('/forgot-password', origin).href;
    await this.mailer.send(changeWarningEmail(email, locale, url));
  }

  /** For the emails nobody waits for: never throws. */
  private async tryToSend(
    user: User,
    locale: Locale,
    write: typeof welcomeEmail,
  ): Promise<void> {
    try {
      await this.deliver(user, user.email, locale, write);
    } catch (error) {
      this.notSent(error);
    }
  }

  /**
   * Sends a link, which replaces the previous one. If it cannot leave, the
   * previous one works again, and it throws. Sends nothing (false) if the
   * account's address changed since the request began, or, for a link sent
   * again, if the change it was for is gone.
   */
  private async deliver(
    user: User,
    email: string,
    locale: Locale,
    write: typeof welcomeEmail,
    { again = false } = {},
  ): Promise<boolean> {
    const userId = user.id;
    const { token, row } = newLinkToken(LINK_TTL_MS);
    const stored = await this.prisma.$transaction(async (tx) => {
      const current = await lockSignedInUser(tx, user);
      if (current.email !== user.email) return null;
      const before = await tx.emailConfirmation.findUnique({
        where: { userId },
      });
      if (again && email !== current.email && before?.email !== email)
        return null;
      await tx.emailConfirmation.upsert({
        where: { userId },
        create: { userId, email, ...row },
        update: { email, ...row },
      });
      return { before };
    });
    if (!stored) return false;
    try {
      const origin = this.config.get('CORS_ORIGIN', { infer: true });
      await this.mailer.send(
        write(email, locale, linkTo(origin, '/confirm-email', token)),
      );
    } catch (error) {
      // It may still arrive: its link must work.
      if (error instanceof MailTimeout) {
        this.logger.error(`Confirmation email: ${error.message}`);
        return true;
      }
      // Its own row only: another request may have replaced it since.
      const own = { userId, tokenHash: row.tokenHash };
      if (stored.before)
        await this.prisma.emailConfirmation.updateMany({
          where: own,
          data: stored.before,
        });
      else await this.prisma.emailConfirmation.deleteMany({ where: own });
      throw error;
    }
    return true;
  }
}

import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Locale } from '@kanbase/shared';
import { Env } from '../config/env.js';
import type { User } from '../generated/prisma/client.js';
import { Mailer } from '../mail/mailer.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { confirmationEmail, welcomeEmail } from './email-confirmation-email.js';
import { hashToken, linkTo, newLinkToken } from './link-token.js';
import { RequestLimit } from './request-limit.js';

const HOUR_MS = 60 * 60 * 1000;
const LINK_TTL_MS = 24 * HOUR_MS;
const WELCOMES_PER_HOUR_AND_IP = 10;
const LINKS_PER_HOUR_AND_ACCOUNT = 3;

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

  /** After the account's address changed. Never throws, as above. */
  async addressChanged(user: User, locale: Locale): Promise<void> {
    if (!this.mailer.available || this.perAccount.take(user.id) !== null)
      return;
    await this.tryToSend(user, locale, confirmationEmail);
  }

  /**
   * Sends a new link, which replaces the previous one. Returns the seconds to
   * wait when too many were asked for, else null.
   */
  async sendAgain(user: User, locale: Locale): Promise<number | null> {
    // Confirmed since, on another device: nothing left to ask.
    if (user.emailVerifiedAt) return null;
    if (!this.mailer.available)
      throw new ServiceUnavailableException('Emails are not set up');
    const wait = this.perAccount.take(user.id);
    if (wait !== null) return wait;
    if (!(await this.tryToSend(user, locale, confirmationEmail)))
      throw new ServiceUnavailableException('The email could not be sent');
    return null;
  }

  /** Confirms the address the link was sent to, and returns it. */
  async confirm(token: string): Promise<string> {
    const link = await this.prisma.emailConfirmation.findFirst({
      where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
    });
    // Only if it is still the account's address.
    const { count } = link
      ? await this.prisma.user.updateMany({
          where: { id: link.userId, email: link.email },
          data: { emailVerifiedAt: new Date() },
        })
      : { count: 0 };
    if (!link || count === 0)
      throw new BadRequestException('This link has expired or was replaced');
    return link.email;
  }

  /** Whether the email left; a failure is logged, without the address. */
  private async tryToSend(
    { id: userId, email }: User,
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
      this.logger.error(
        `Confirmation email not sent: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      return false;
    }
  }
}

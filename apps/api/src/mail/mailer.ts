import { Logger, ServiceUnavailableException } from '@nestjs/common';
import type { Env } from '../config/env.js';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Shown in `html` as `<img src="cid:{id}">`. */
  images?: { id: string; filename: string; base64: string }[];
}

/** No answer in time: unlike after a refusal, the email may have left. */
export class MailTimeout extends Error {
  constructor() {
    super('The email service did not answer in time');
  }
}

/** Sends the app's emails: the only place that knows the sending service. */
export abstract class Mailer {
  /** False when no email can leave (production without a key). */
  abstract readonly available: boolean;
  abstract send(mail: Mail): Promise<void>;
}

const TIMEOUT_MS = 10_000;

/** Over HTTPS rather than SMTP, which Railway blocks on its smaller plans. */
class ResendMailer extends Mailer {
  readonly available = true;

  constructor(
    private readonly url: string,
    private readonly key: string,
    private readonly from: string,
  ) {
    super();
  }

  async send({ images, ...mail }: Mail): Promise<void> {
    const response = await fetch(`${this.url}/emails`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${this.key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from: this.from,
        ...mail,
        attachments: images?.map(({ id, filename, base64 }) => ({
          content_id: id,
          filename,
          content: base64,
        })),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch((error: unknown) => {
      throw error instanceof DOMException && error.name === 'TimeoutError'
        ? new MailTimeout()
        : error;
    });
    if (response.ok) return;
    // Its name only: the message can repeat the address, and this is logged.
    const error = (await response.json().catch(() => null)) as {
      name?: string;
    } | null;
    throw new Error(
      `Resend answered ${response.status} (${error?.name ?? 'no details'})`,
    );
  }
}

/** Development without a key: the email shows in the console, link included. */
class ConsoleMailer extends Mailer {
  readonly available = true;
  private readonly logger = new Logger('Mail');

  send({ to, subject, text }: Mail): Promise<void> {
    this.logger.log(
      `Not sent (no RESEND_API_KEY)\nTo: ${to}\n${subject}\n\n${text}`,
    );
    return Promise.resolve();
  }
}

/** Production without a key: refuses rather than write a link in the logs. */
class UnavailableMailer extends Mailer {
  readonly available = false;

  send(): Promise<void> {
    return Promise.reject(
      new ServiceUnavailableException('Emails are not set up'),
    );
  }
}

type MailEnv = Pick<
  Env,
  'NODE_ENV' | 'RESEND_API_KEY' | 'RESEND_API_URL' | 'EMAIL_FROM'
>;

export function createMailer(env: MailEnv): Mailer {
  // One is never set without the other (validateEnv).
  if (env.RESEND_API_KEY && env.EMAIL_FROM)
    return new ResendMailer(
      env.RESEND_API_URL,
      env.RESEND_API_KEY,
      env.EMAIL_FROM,
    );
  if (env.NODE_ENV !== 'production') return new ConsoleMailer();
  new Logger('Mail').warn(
    'RESEND_API_KEY and EMAIL_FROM are not set: no email can be sent',
  );
  return new UnavailableMailer();
}

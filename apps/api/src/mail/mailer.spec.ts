import { Logger } from '@nestjs/common';
import { validateEnv } from '../config/env.js';
import { createMailer, MailTimeout } from './mailer.js';

const required = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  JWT_SECRET: 'a'.repeat(32),
};
const withKey = {
  ...required,
  RESEND_API_KEY: 're_test',
  EMAIL_FROM: 'Kanbase <hello@example.com>',
};
const mail = {
  to: 'ada@example.com',
  subject: 'Subject',
  text: 'Open https://app.example/#token=secret',
  html: '<p>Open</p>',
};

describe('createMailer', () => {
  const fetchMock = vi.fn<typeof fetch>();
  let logged: string[];

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    logged = [];
    for (const level of ['log', 'warn', 'error'] as const)
      vi.spyOn(Logger.prototype, level).mockImplementation((message) => {
        logged.push(String(message));
      });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends through Resend when a key is set', async () => {
    fetchMock.mockResolvedValue(new Response('{"id":"1"}'));

    await createMailer(validateEnv(withKey)).send(mail);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    expect(new Headers(init?.headers).get('authorization')).toBe(
      'Bearer re_test',
    );
    expect(JSON.parse(init?.body as string)).toEqual({
      ...mail,
      from: 'Kanbase <hello@example.com>',
    });
  });

  it('attaches the images shown in the text, under the id it uses', async () => {
    fetchMock.mockResolvedValue(new Response('{"id":"1"}'));

    await createMailer(validateEnv(withKey)).send({
      ...mail,
      images: [{ id: 'logo', filename: 'logo.png', base64: 'aGk=' }],
    });

    const body = JSON.parse(
      fetchMock.mock.calls[0]![1]?.body as string,
    ) as Record<string, unknown>;
    expect(body.attachments).toEqual([
      { content_id: 'logo', filename: 'logo.png', content: 'aGk=' },
    ]);
    expect(body).not.toHaveProperty('images');
  });

  it('fails when Resend refuses, without repeating its message (it may hold the address)', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { name: 'validation_error', message: 'Not allowed: ada@example.com' },
        { status: 403 },
      ),
    );

    await expect(createMailer(validateEnv(withKey)).send(mail)).rejects.toThrow(
      /^Resend answered 403 \(validation_error\)$/,
    );
  });

  it('tells a missing answer from a refusal: the email may have left', async () => {
    fetchMock.mockRejectedValue(new DOMException('Too long', 'TimeoutError'));

    await expect(
      createMailer(validateEnv(withKey)).send(mail),
    ).rejects.toBeInstanceOf(MailTimeout);
  });

  it('shows the email in the console in development without a key', async () => {
    const mailer = createMailer(validateEnv(required));

    expect(mailer.available).toBe(true);
    await mailer.send(mail);

    expect(logged.join('\n')).toContain('#token=secret');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('is unavailable in production without a key, and never logs the link', async () => {
    const mailer = createMailer(
      validateEnv({ ...required, NODE_ENV: 'production' }),
    );

    expect(mailer.available).toBe(false);
    await expect(mailer.send(mail)).rejects.toThrow();
    expect(logged.join('\n')).toContain('RESEND_API_KEY');
    expect(logged.join('\n')).not.toContain('secret');
  });
});

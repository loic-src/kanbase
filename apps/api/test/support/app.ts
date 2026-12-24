import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types.js';
import { configureApp } from '../../src/app.setup.js';
import { AppModule } from '../../src/app.module.js';
import { type Mail, Mailer } from '../../src/mail/mailer.js';

/** Keeps the emails instead of sending them. */
export class TestMailer extends Mailer {
  available = true;
  readonly sent: Mail[] = [];

  send(mail: Mail): Promise<void> {
    this.sent.push(mail);
    return Promise.resolve();
  }
}

/** Boots the real application, configured exactly like main.ts, but for its emails. */
export async function createTestApp(
  mailer: Mailer = new TestMailer(),
): Promise<INestApplication<App>> {
  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(Mailer)
    .useValue(mailer)
    .compile();

  const app = moduleFixture.createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();
  return app;
}

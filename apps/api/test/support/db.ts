import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';

/** Empties every table. Deleting users cascades to all other tables. */
export async function resetDb(app: INestApplication): Promise<void> {
  await app.get(PrismaService).$executeRaw`TRUNCATE TABLE "User" CASCADE`;
}

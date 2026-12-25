import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { BoardsModule } from './boards/boards.module.js';
import { CardsModule } from './cards/cards.module.js';
import { ChecklistModule } from './checklist/checklist.module.js';
import { InvitationsModule } from './invitations/invitations.module.js';
import { ListsModule } from './lists/lists.module.js';
import { validateEnv } from './config/env.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    PrismaModule,
    AuthModule,
    BoardsModule,
    InvitationsModule,
    ListsModule,
    CardsModule,
    ChecklistModule,
  ],
  controllers: [AppController],
  providers: [],
})
export class AppModule {}

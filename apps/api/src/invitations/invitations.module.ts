import { Module } from '@nestjs/common';
import { BoardsModule } from '../boards/boards.module.js';
import { MailModule } from '../mail/mail.module.js';
import { BoardInvitationsController } from './board-invitations.controller.js';
import { BoardInvitationsService } from './board-invitations.service.js';

@Module({
  imports: [BoardsModule, MailModule],
  controllers: [BoardInvitationsController],
  providers: [BoardInvitationsService],
})
export class InvitationsModule {}

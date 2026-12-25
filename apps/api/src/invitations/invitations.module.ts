import { Module } from '@nestjs/common';
import { BoardsModule } from '../boards/boards.module.js';
import { MailModule } from '../mail/mail.module.js';
import { BoardInvitationsController } from './board-invitations.controller.js';
import { BoardInvitationsService } from './board-invitations.service.js';
import { InvitationsController } from './invitations.controller.js';
import { InvitationsService } from './invitations.service.js';

@Module({
  imports: [BoardsModule, MailModule],
  controllers: [BoardInvitationsController, InvitationsController],
  providers: [BoardInvitationsService, InvitationsService],
})
export class InvitationsModule {}

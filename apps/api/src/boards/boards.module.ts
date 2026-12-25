import { Module } from '@nestjs/common';
import { BoardsController } from './boards.controller.js';
import { BoardsService } from './boards.service.js';
import { MembersController } from './members.controller.js';
import { MembersService } from './members.service.js';

@Module({
  controllers: [BoardsController, MembersController],
  providers: [BoardsService, MembersService],
  exports: [BoardsService],
})
export class BoardsModule {}

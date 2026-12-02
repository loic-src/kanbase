import { PartialType } from '@nestjs/swagger';
import type { CreateBoardRequest } from '@kanbase/shared';
import { TextField } from '../../common/text-field.decorator.js';

export class CreateBoardDto implements CreateBoardRequest {
  @TextField(100, 'Freelance')
  title: string;
}

export class UpdateBoardDto extends PartialType(CreateBoardDto) {}

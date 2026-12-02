import type { CreateBoardRequest, UpdateBoardRequest } from '@kanbase/shared';
import { Omittable } from '../../common/omittable.decorator.js';
import { TextField } from '../../common/text-field.decorator.js';

export class CreateBoardDto implements CreateBoardRequest {
  @TextField(100, 'Freelance')
  title: string;
}

// Not PartialType(): it adds @IsOptional(), which would let null through.
export class UpdateBoardDto implements UpdateBoardRequest {
  @Omittable()
  @TextField(100, 'Freelance')
  title?: string;
}

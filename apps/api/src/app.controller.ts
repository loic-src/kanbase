import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from './auth/public.decorator.js';
import { HealthResponseDto } from './dto/health-response.dto.js';

@ApiTags('General')
@Controller()
export class AppController {
  constructor() {}

  @Public()
  @Get('health')
  @ApiOperation({
    summary: 'Check API health',
    description: 'Returns the current API health status.',
  })
  @ApiOkResponse({
    description: 'API is healthy',
    type: HealthResponseDto,
  })
  health(): HealthResponseDto {
    return {
      status: 'ok',
      checkedAt: new Date().toISOString(),
    };
  }
}

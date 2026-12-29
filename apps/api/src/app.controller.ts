import { Controller, Get, HttpStatus, Logger, Res } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from './auth/public.decorator.js';
import { HealthResponseDto } from './dto/health-response.dto.js';
import { PrismaService } from './prisma/prisma.service.js';

/** Past this delay, the database is reported down instead of waiting. */
export const HEALTH_DB_TIMEOUT_MS = 2000;

@ApiTags('General')
@Controller()
export class AppController {
  private readonly logger = new Logger(AppController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('health')
  @ApiOperation({
    summary: 'Check API health',
    description:
      'Checks that the API is running and that the database answers a test query.',
  })
  @ApiOkResponse({
    description: 'The API and the database are up.',
    type: HealthResponseDto,
  })
  @ApiServiceUnavailableResponse({
    description: 'The database did not answer in time.',
    type: HealthResponseDto,
  })
  async health(
    @Res({ passthrough: true }) res: Response,
  ): Promise<HealthResponseDto> {
    const databaseUp = await this.isDatabaseUp();
    if (!databaseUp) res.status(HttpStatus.SERVICE_UNAVAILABLE);
    return {
      status: databaseUp ? 'ok' : 'error',
      database: databaseUp ? 'up' : 'down',
      checkedAt: new Date().toISOString(),
    };
  }

  private async isDatabaseUp(): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`no answer after ${HEALTH_DB_TIMEOUT_MS} ms`)),
        HEALTH_DB_TIMEOUT_MS,
      );
    });
    try {
      await Promise.race([this.prisma.$queryRaw`SELECT 1`, timeout]);
      return true;
    } catch (error) {
      this.logger.warn(
        `Health check: database down (${error instanceof Error ? error.message : String(error)})`,
      );
      return false;
    } finally {
      clearTimeout(timer);
    }
  }
}

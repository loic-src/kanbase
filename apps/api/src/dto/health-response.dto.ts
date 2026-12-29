import { ApiProperty } from '@nestjs/swagger';

export class HealthResponseDto {
  @ApiProperty({
    enum: ['ok', 'error'],
    example: 'ok',
    description: 'ok when the API can serve requests, error otherwise.',
  })
  status: 'ok' | 'error';

  @ApiProperty({
    enum: ['up', 'down'],
    example: 'up',
    description: 'Whether the database answered a test query in time.',
  })
  database: 'up' | 'down';

  @ApiProperty({
    example: '2026-11-10T10:00:00.000Z',
    description: 'Date and time when the health check was performed.',
    format: 'date-time',
  })
  checkedAt: string;
}

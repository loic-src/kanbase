import { ApiProperty } from '@nestjs/swagger';

export class HealthResponseDto {
  @ApiProperty({
    example: 'ok',
    description: 'Current API health status',
  })
  status: 'ok';

  @ApiProperty({
    example: '2026-11-10T10:00:00.000Z',
    description: 'Date and time when the health check was performed',
    format: 'date-time',
  })
  checkedAt: string;
}

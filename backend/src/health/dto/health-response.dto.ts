import { ApiProperty } from '@nestjs/swagger';

export type HealthStatus = 'ok' | 'degraded';
export type ComponentStatus = 'up' | 'down';

export class HealthResponseDto {
  @ApiProperty({
    description: 'Trang thai tong the cua he thong',
    enum: ['ok', 'degraded'],
    example: 'ok',
  })
  status!: HealthStatus;

  @ApiProperty({
    description: 'Trang thai ket noi co so du lieu',
    enum: ['up', 'down'],
    example: 'up',
  })
  database!: ComponentStatus;

  @ApiProperty({
    description: 'Thoi diem phan hoi (ISO 8601, mui gio Asia/Ho_Chi_Minh)',
    example: '2026-01-01T08:00:00.000Z',
  })
  timestamp!: string;

  @ApiProperty({ description: 'Thoi gian hoat dong cua process (giay)', example: 120 })
  uptime!: number;

  @ApiProperty({ description: 'Mui gio cau hinh cua he thong', example: 'Asia/Ho_Chi_Minh' })
  timezone!: string;
}

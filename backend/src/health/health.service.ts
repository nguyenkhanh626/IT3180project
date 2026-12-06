import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ComponentStatus, HealthResponseDto } from './dto/health-response.dto';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly dataSource: DataSource) {}

  async check(): Promise<HealthResponseDto> {
    const database = await this.checkDatabase();

    return {
      status: database === 'up' ? 'ok' : 'degraded',
      database,
      timestamp: new Date().toISOString(),
      uptime: Math.round(process.uptime()),
      timezone: process.env.TZ ?? 'Asia/Ho_Chi_Minh',
    };
  }

  private async checkDatabase(): Promise<ComponentStatus> {
    try {
      await this.dataSource.query('SELECT 1');
      return 'up';
    } catch (error) {
      this.logger.warn(`Khong ket noi duoc PostgreSQL: ${(error as Error).message}`);
      return 'down';
    }
  }
}

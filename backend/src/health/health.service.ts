import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface HealthCheckResponse {
  status: string;
  uptime: number;
  timestamp: string;
  environment: string;
  database: {
    status: 'connected' | 'disconnected';
  };
}

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthCheckResponse> {
    const isDbHealthy = await this.prisma.isHealthy();

    return {
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      database: {
        status: isDbHealthy ? 'connected' : 'disconnected',
      },
    };
  }
}

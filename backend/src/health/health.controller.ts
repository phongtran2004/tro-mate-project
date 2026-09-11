import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { HealthCheckResponse, HealthService } from './health.service';

@ApiTags('System')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'Service & Database Health Status' })
  @ApiResponse({
    status: 200,
    description: 'System health status and database connectivity details',
    schema: {
      example: {
        success: true,
        statusCode: 200,
        data: {
          status: 'ok',
          uptime: 12.34,
          timestamp: '2026-09-10T00:00:00.000Z',
          environment: 'development',
          database: {
            status: 'connected',
          },
        },
        timestamp: '2026-09-10T00:00:00.000Z',
      },
    },
  })
  async check(): Promise<HealthCheckResponse> {
    return this.healthService.check();
  }
}

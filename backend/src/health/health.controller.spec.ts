import { describe, it, expect, beforeEach, vi } from 'vitest';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

describe('HealthController', () => {
  let controller: HealthController;
  let service: HealthService;

  beforeEach(() => {
    const mockPrismaService = {
      isHealthy: vi.fn().mockResolvedValue(true),
    } as any;

    service = new HealthService(mockPrismaService);
    controller = new HealthController(service);
  });

  it('should return health status ok with database connected', async () => {
    const result = await controller.check();

    expect(result.status).toBe('ok');
    expect(result.database.status).toBe('connected');
    expect(result.uptime).toBeGreaterThanOrEqual(0);
    expect(result.timestamp).toBeDefined();
  });
});

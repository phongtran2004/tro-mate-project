import { describe, it, expect } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { PayosService } from './payos.service';

function createMockModeService() {
  const config = { get: () => undefined } as any; // no gateway keys => mock mode
  return new PayosService(config);
}

describe('PayosService', () => {
  describe('verifyWebhook in mock mode', () => {
    it('rejects every webhook because no signature can be verified', async () => {
      const service = createMockModeService();

      expect(service.isMockMode()).toBe(true);
      await expect(
        service.verifyWebhook({ data: { orderCode: 123, amount: 50000000 } }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('isDefinitePayoutRejection', () => {
    const service = createMockModeService();

    it('treats a gateway 4xx answer as a definite rejection (safe to refund)', () => {
      expect(service.isDefinitePayoutRejection({ status: 400 })).toBe(true);
      expect(service.isDefinitePayoutRejection({ status: 403 })).toBe(true);
      expect(
        service.isDefinitePayoutRejection(new BadRequestException('IP not whitelisted')),
      ).toBe(true);
    });

    it('treats timeouts, connection errors and 5xx as an unknown outcome (not safe to refund)', () => {
      expect(service.isDefinitePayoutRejection(new Error('connection timeout'))).toBe(false);
      expect(service.isDefinitePayoutRejection({ status: undefined })).toBe(false);
      expect(service.isDefinitePayoutRejection({ status: 502 })).toBe(false);
    });
  });
});

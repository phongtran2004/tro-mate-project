import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationOtpService } from './notification-otp.service';

const PHONE = '0901234567';

function createService(env: Record<string, string | undefined>) {
  return new NotificationOtpService({ get: (key: string) => env[key] } as any);
}

/** Lấy mã vừa sinh bằng cách chặn lời gọi tới cổng SMS (giả lập gửi thành công). */
function captureSentCode(service: NotificationOtpService) {
  const sent: { code?: string } = {};
  vi.spyOn(service as any, 'dispatchSmsGateway').mockImplementation(
    async (_phone: unknown, code: unknown) => {
      sent.code = String(code);
      return true;
    },
  );
  return sent;
}

describe('NotificationOtpService', () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  describe('default configuration (no bypass)', () => {
    it('never accepts the test code 123456 and never returns the OTP in the response', async () => {
      // NODE_ENV is deliberately left unset: a deployment that forgets it must still be safe
      const service = createService({});
      captureSentCode(service);

      const response = await service.sendOtp(PHONE, 'REGISTER');

      expect(response.debugOtp).toBeUndefined();
      expect(await service.verifyOtp(PHONE, '123456', 'REGISTER')).toBe(false);
    });

    it('accepts the real code exactly once', async () => {
      const service = createService({});
      const sent = captureSentCode(service);
      await service.sendOtp(PHONE, 'REGISTER');

      expect(await service.verifyOtp(PHONE, sent.code!, 'REGISTER')).toBe(true);
      expect(await service.verifyOtp(PHONE, sent.code!, 'REGISTER')).toBe(false);
    });

    it('fails instead of reporting success when the SMS cannot be delivered', async () => {
      const service = createService({});
      vi.spyOn(service as any, 'dispatchSmsGateway').mockResolvedValue(false);

      await expect(service.sendOtp(PHONE, 'REGISTER')).rejects.toThrow(
        'Hệ thống chưa gửi được mã OTP qua SMS',
      );
    });

    it('cancels the code after 5 wrong attempts, so it cannot be brute-forced', async () => {
      const service = createService({});
      const sent = captureSentCode(service);
      await service.sendOtp(PHONE, 'REGISTER');
      const wrong = sent.code === '000000' ? '111111' : '000000';

      for (let i = 0; i < 5; i++) {
        expect(await service.verifyOtp(PHONE, wrong, 'REGISTER')).toBe(false);
      }

      expect(await service.verifyOtp(PHONE, sent.code!, 'REGISTER')).toBe(false);
    });

    it('refuses to send another code to the same number within the cooldown', async () => {
      const service = createService({});
      captureSentCode(service);
      await service.sendOtp(PHONE, 'REGISTER');

      await expect(service.sendOtp(PHONE, 'REGISTER')).rejects.toThrow(
        /Vui lòng chờ \d+ giây/,
      );
    });
  });

  describe('OTP_DEV_BYPASS', () => {
    it('enables the test code and debugOtp when explicitly turned on outside production', async () => {
      const service = createService({ OTP_DEV_BYPASS: 'true', NODE_ENV: 'development' });
      vi.spyOn(service as any, 'dispatchSmsGateway').mockResolvedValue(false);

      const response = await service.sendOtp(PHONE, 'REGISTER');

      expect(response.debugOtp).toMatch(/^\d{6}$/);
      expect(await service.verifyOtp(PHONE, '123456', 'REGISTER')).toBe(true);
    });

    it('is ignored in production even if the flag is set', async () => {
      const service = createService({ OTP_DEV_BYPASS: 'true', NODE_ENV: 'production' });
      captureSentCode(service);

      const response = await service.sendOtp(PHONE, 'REGISTER');

      expect(response.debugOtp).toBeUndefined();
      expect(await service.verifyOtp(PHONE, '123456', 'REGISTER')).toBe(false);
    });
  });
});

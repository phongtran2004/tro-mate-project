import { Injectable, Logger } from '@nestjs/common';
import { IOtpService } from '../interfaces/otp-service.interface';

interface OtpEntry {
  code: string;
  expiresAt: number;
}

@Injectable()
export class MockOtpService implements IOtpService {
  private readonly logger = new Logger(MockOtpService.name);
  // In-memory OTP storage: key = `${purpose}:${phoneNumber}`
  private readonly storage = new Map<string, OtpEntry>();
  private readonly ttlMs = 5 * 60 * 1000; // 5 minutes

  async sendOtp(phoneNumber: string, purpose: string): Promise<{ success: boolean; message: string; debugOtp?: string }> {
    const key = `${purpose}:${phoneNumber}`;
    // Generate 6-digit OTP (e.g. 100000 - 999999)
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + this.ttlMs;

    this.storage.set(key, { code, expiresAt });
    this.logger.log(`📱 [Mock OTP] Sent OTP to ${phoneNumber} for ${purpose}: [ ${code} ] (Expires in 5 minutes)`);

    const isDevOrTest = process.env.NODE_ENV !== 'production';

    return {
      success: true,
      message: `Mã OTP đã được gửi đến số điện thoại ${phoneNumber}.`,
      ...(isDevOrTest && { debugOtp: code }),
    };
  }

  async verifyOtp(phoneNumber: string, code: string, purpose: string): Promise<boolean> {
    // Universal development bypass code for automated integration testing if needed
    if (process.env.NODE_ENV !== 'production' && code === '123456') {
      this.logger.log(`📱 [Mock OTP] Accepted bypass code 123456 for ${phoneNumber}`);
      return true;
    }

    const key = `${purpose}:${phoneNumber}`;
    const entry = this.storage.get(key);

    if (!entry) {
      this.logger.warn(`📱 [Mock OTP] No active OTP found for ${phoneNumber} (${purpose})`);
      return false;
    }

    if (Date.now() > entry.expiresAt) {
      this.logger.warn(`📱 [Mock OTP] OTP expired for ${phoneNumber} (${purpose})`);
      this.storage.delete(key);
      return false;
    }

    const isValid = entry.code === code.trim();
    if (isValid) {
      this.storage.delete(key); // Invalidate once verified
    }
    return isValid;
  }
}

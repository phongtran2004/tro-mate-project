import { randomInt } from 'node:crypto';
import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IOtpService } from '../interfaces/otp-service.interface';

interface OtpEntry {
  code: string;
  expiresAt: number;
  sentAt: number;
  failedAttempts: number;
}

/** Mã thử cố định, chỉ có hiệu lực khi bật OTP_DEV_BYPASS ở môi trường không phải production. */
const DEV_TEST_CODE = '123456';

@Injectable()
export class NotificationOtpService implements IOtpService {
  private readonly logger = new Logger(NotificationOtpService.name);
  private readonly storage = new Map<string, OtpEntry>();
  private readonly ttlMs = 5 * 60 * 1000; // 5 minutes
  private readonly resendCooldownMs = 60 * 1000;
  private readonly maxFailedAttempts = 5;

  constructor(private readonly configService: ConfigService) {}

  /**
   * Chế độ thử nghiệm phải được bật tường minh bằng OTP_DEV_BYPASS=true và không bao giờ có
   * hiệu lực khi NODE_ENV=production. Mặc định (không cấu hình gì) là tắt, nên một bản triển khai
   * quên đặt NODE_ENV cũng không mở cửa hậu.
   */
  private isDevBypassEnabled(): boolean {
    return (
      this.configService.get<string>('OTP_DEV_BYPASS') === 'true' &&
      this.configService.get<string>('NODE_ENV') !== 'production'
    );
  }

  /**
   * Generates a 6-digit OTP and dispatches via SMS Gateway (SpeedSMS, eSMS, Twilio)
   */
  async sendOtp(
    phoneNumber: string,
    purpose: string,
  ): Promise<{ success: boolean; message: string; debugOtp?: string }> {
    const key = `${purpose}:${phoneNumber}`;
    const devBypass = this.isDevBypassEnabled();

    // Chống gửi dồn dập: mỗi số chỉ được yêu cầu mã mới sau một khoảng chờ
    const existing = this.storage.get(key);
    if (existing && Date.now() - existing.sentAt < this.resendCooldownMs) {
      const waitSeconds = Math.ceil(
        (this.resendCooldownMs - (Date.now() - existing.sentAt)) / 1000,
      );
      throw new HttpException(
        `Vui lòng chờ ${waitSeconds} giây trước khi yêu cầu mã OTP mới.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Mã 6 chữ số sinh bằng bộ sinh số ngẫu nhiên an toàn mật mã
    const code = randomInt(100000, 1000000).toString();
    const now = Date.now();
    this.storage.set(key, {
      code,
      expiresAt: now + this.ttlMs,
      sentAt: now,
      failedAttempts: 0,
    });

    const sentViaSms = await this.dispatchSmsGateway(phoneNumber, code);

    if (!sentViaSms) {
      if (!devBypass) {
        // Không gửi được SMS thì không báo thành công và không ghi mã ra log
        this.storage.delete(key);
        this.logger.error(
          `SMS gateway could not deliver the OTP to ${phoneNumber} (${purpose})`,
        );
        throw new ServiceUnavailableException(
          'Hệ thống chưa gửi được mã OTP qua SMS. Vui lòng thử lại sau.',
        );
      }
      this.logger.log(
        `\n======================================================\n` +
          `📲 [SMS OTP DISPATCH - OTP_DEV_BYPASS]\n` +
          `🎯 Đến số điện thoại: ${phoneNumber}\n` +
          `🔐 Mã OTP xác thực (6 số): [ ${code} ]\n` +
          `⏱️ Thời hạn: 5 phút\n` +
          `======================================================\n`,
      );
    }

    return {
      success: true,
      message: `Mã OTP đã được gửi đến số điện thoại ${phoneNumber} qua tin nhắn SMS.`,
      ...(devBypass && { debugOtp: code }),
    };
  }

  /**
   * Verifies an OTP code provided by the user
   */
  async verifyOtp(
    phoneNumber: string,
    code: string,
    purpose: string,
  ): Promise<boolean> {
    const cleanCode = code ? code.trim() : '';

    if (this.isDevBypassEnabled() && cleanCode === DEV_TEST_CODE) {
      this.logger.warn(
        `🔑 [OTP_DEV_BYPASS] Accepted test code for ${phoneNumber} (${purpose})`,
      );
      return true;
    }

    const key = `${purpose}:${phoneNumber}`;
    const entry = this.storage.get(key);

    if (!entry) {
      this.logger.warn(
        `❌ [OTP Failed] Không tìm thấy mã OTP cho ${phoneNumber} (${purpose})`,
      );
      return false;
    }

    if (Date.now() > entry.expiresAt) {
      this.logger.warn(
        `❌ [OTP Expired] Mã OTP cho ${phoneNumber} đã hết hạn (${purpose})`,
      );
      this.storage.delete(key);
      return false;
    }

    const isValid = entry.code === cleanCode;
    if (isValid) {
      this.logger.log(
        `✅ [OTP Verified] Xác thực thành công cho ${phoneNumber}`,
      );
      this.storage.delete(key); // Invalidate once verified
      return true;
    }

    // Chống dò mã: sai quá số lần cho phép thì hủy mã, người dùng phải yêu cầu mã mới
    entry.failedAttempts += 1;
    if (entry.failedAttempts >= this.maxFailedAttempts) {
      this.storage.delete(key);
      this.logger.warn(
        `❌ [OTP Locked] Hủy mã OTP của ${phoneNumber} (${purpose}) sau ${this.maxFailedAttempts} lần nhập sai`,
      );
    }
    return false;
  }

  /**
   * Private: Send via SMS Gateway (SpeedSMS, eSMS, or Twilio)
   */
  private async dispatchSmsGateway(
    phoneNumber: string,
    code: string,
  ): Promise<boolean> {
    const speedsmsToken = this.configService.get<string>('SPEEDSMS_AUTH_TOKEN');
    const esmsKey = this.configService.get<string>('ESMS_API_KEY');
    const esmsSecret = this.configService.get<string>('ESMS_SECRET_KEY');
    const twilioSid = this.configService.get<string>('TWILIO_ACCOUNT_SID');
    const twilioToken = this.configService.get<string>('TWILIO_AUTH_TOKEN');
    const twilioFrom = this.configService.get<string>('TWILIO_PHONE_NUMBER');

    // 1. SpeedSMS (Popular in Vietnam)
    if (speedsmsToken) {
      try {
        const res = await fetch('https://api.speedsms.vn/index.php/sms/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Basic ${Buffer.from(speedsmsToken + ':x').toString('base64')}`,
          },
          body: JSON.stringify({
            to: [phoneNumber],
            content: `Ma xac thuc Tro Mate cua ban la: ${code}. Ma co hieu luc trong 5 phut.`,
            sms_type: 2, // Brandname OTP
          }),
        });
        const data = await res.json();
        if (data?.status === 'success') {
          this.logger.log(
            `✅ [SpeedSMS] Đã bắn SMS OTP thành công tới ${phoneNumber}`,
          );
          return true;
        }
      } catch (err: any) {
        this.logger.error(`❌ [SpeedSMS] Lỗi: ${err.message}`);
      }
    }

    // 2. eSMS.vn (Popular in Vietnam)
    if (esmsKey && esmsSecret) {
      try {
        const res = await fetch(
          `http://rest.esms.vn/MainService.svc/json/SendMultipleMessage_V4_post_json`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ApiKey: esmsKey,
              SecretKey: esmsSecret,
              Phone: phoneNumber,
              Content: `Ma xac thuc Tro Mate cua ban la ${code}`,
              SmsType: 2,
            }),
          },
        );
        const data = await res.json();
        if (data?.CodeResult === '100') {
          this.logger.log(
            `✅ [eSMS] Đã gửi SMS OTP thành công tới ${phoneNumber}`,
          );
          return true;
        }
      } catch (err: any) {
        this.logger.error(`❌ [eSMS] Lỗi: ${err.message}`);
      }
    }

    // 3. Twilio SMS
    if (twilioSid && twilioToken && twilioFrom) {
      try {
        const formattedPhone = phoneNumber.startsWith('0')
          ? '+84' + phoneNumber.slice(1)
          : phoneNumber.startsWith('+')
            ? phoneNumber
            : '+84' + phoneNumber;

        const body = new URLSearchParams({
          To: formattedPhone,
          From: twilioFrom,
          Body: `Ma xac thuc Tro Mate cua ban la: ${code}. Ma co hieu luc trong 5 phut.`,
        });

        const res = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
              Authorization: `Basic ${Buffer.from(twilioSid + ':' + twilioToken).toString('base64')}`,
            },
            body: body.toString(),
          },
        );
        if (res.ok) {
          this.logger.log(
            `✅ [Twilio] Đã gửi SMS OTP thành công tới ${phoneNumber}`,
          );
          return true;
        }
      } catch (err: any) {
        this.logger.error(`❌ [Twilio] Lỗi: ${err.message}`);
      }
    }

    return false;
  }
}

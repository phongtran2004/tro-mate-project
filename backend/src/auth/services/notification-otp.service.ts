import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IOtpService } from '../interfaces/otp-service.interface';

interface OtpEntry {
  code: string;
  expiresAt: number;
}

@Injectable()
export class NotificationOtpService implements IOtpService {
  private readonly logger = new Logger(NotificationOtpService.name);
  private readonly storage = new Map<string, OtpEntry>();
  private readonly ttlMs = 5 * 60 * 1000; // 5 minutes

  constructor(private readonly configService: ConfigService) {}

  /**
   * Generates a 6-digit OTP and dispatches via SMS Gateway (SpeedSMS, eSMS, Twilio)
   */
  async sendOtp(
    phoneNumber: string,
    purpose: string,
  ): Promise<{ success: boolean; message: string; debugOtp?: string }> {
    const key = `${purpose}:${phoneNumber}`;
    // Generate secure 6-digit OTP (100000 - 999999)
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + this.ttlMs;

    this.storage.set(key, { code, expiresAt });

    // Attempt delivery via SMS Gateway (SpeedSMS / eSMS / Twilio)
    const sentViaSms = await this.dispatchSmsGateway(phoneNumber, code);

    // Fallback / Dev Mode Logging
    if (!sentViaSms) {
      this.logger.log(
        `\n======================================================\n` +
          `📲 [SMS OTP DISPATCH]\n` +
          `🎯 Đến số điện thoại: ${phoneNumber}\n` +
          `🔐 Mã OTP xác thực (6 số): [ ${code} ]\n` +
          `⏱️ Thời hạn: 5 phút\n` +
          `📢 Cần cấu hình SPEEDSMS_AUTH_TOKEN hoặc ESMS_API_KEY trong .env để bắn SMS thật ra điện thoại\n` +
          `======================================================\n`,
      );
    }

    const isDevOrTest = process.env.NODE_ENV !== 'production';

    return {
      success: true,
      message: `Mã OTP đã được gửi đến số điện thoại ${phoneNumber} qua tin nhắn SMS.`,
      ...(isDevOrTest && { debugOtp: code }),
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

    // Universal testing fallback in development mode
    if (process.env.NODE_ENV !== 'production' && cleanCode === '123456') {
      this.logger.log(
        `🔑 [OTP Verified] Accepted test code 123456 for ${phoneNumber}`,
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
    }
    return isValid;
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

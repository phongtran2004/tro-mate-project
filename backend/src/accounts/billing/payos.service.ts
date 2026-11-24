import { setDefaultResultOrder } from 'node:dns';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PayOS } from '@payos/node';
import { ProxyAgent, fetch as undiciFetch } from 'undici';

try {
  setDefaultResultOrder('ipv4first');
} catch {
  // Ignore fallback
}

export interface CreatePaymentLinkParams {
  orderCode: number;
  amount: number;
  description: string;
  cancelUrl?: string;
  returnUrl?: string;
}

export interface PaymentLinkResult {
  orderCode: number;
  amount: number;
  description: string;
  accountNumber: string;
  accountName: string;
  bin: string;
  qrCode: string;
  checkoutUrl: string;
  paymentLinkId?: string;
  isMock: boolean;
}

export const BANK_BIN_MAP: Record<string, string> = {
  MB: '970422',
  VCB: '970436',
  TCB: '970407',
  CTG: '970415',
  ICB: '970415',
  BIDV: '970418',
  ACB: '970416',
  VPB: '970432',
  TPB: '970423',
  STB: '970403',
  AGR: '970405',
  HDB: '970437',
  OCB: '970448',
  SHB: '970443',
  VIB: '970441',
  MSB: '970426',
  LPB: '970449',
  SEAB: '970440',
  NAB: '970428',
  SCB: '970429',
  BAB: '970409',
  BVB: '970454',
  VAB: '970427',
  KLB: '970452',
  ABB: '970425',
  VIETBANK: '970433',
  PVCB: '970412',
  PGB: '970430',
  BAOVIET: '970438',
  SAIGONBANK: '970400',
  COOPBANK: '970446',
  SHINHAN: '970424',
  WOORI: '970457',
  TIMO: '963388',
  CAKE: '546034',
  UBANK: '546035',
};

export interface CreatePayoutParams {
  referenceId: string;
  amount: number;
  description: string;
  bankCode: string;
  toAccountNumber: string;
  toAccountName?: string;
}

export interface PayoutResult {
  payoutId: string;
  referenceId: string;
  amount: number;
  status: string;
}

@Injectable()
export class PayosService {
  private readonly logger = new Logger(PayosService.name);
  private payosInstance: PayOS | null = null;
  private payosPayoutInstance: PayOS | null = null;
  private readonly isMock: boolean;

  constructor(private readonly configService: ConfigService) {
    const clientId = this.configService.get<string>('app.payos.clientId') || '';
    const apiKey = this.configService.get<string>('app.payos.apiKey') || '';
    const checksumKey =
      this.configService.get<string>('app.payos.checksumKey') || '';
    const configuredMock =
      this.configService.get<boolean>('app.payos.mockMode') ?? true;

    if (!clientId || !apiKey || !checksumKey || configuredMock) {
      this.isMock = true;
      this.logger.log(
        '💳 PayOS Service initialized in [MOCK / SANDBOX MODE] - Ready for local development & testing.',
      );
    } else {
      this.isMock = false;
      this.payosInstance = new PayOS({
        clientId,
        apiKey,
        checksumKey,
      });
      this.logger.log(
        '💳 PayOS Service initialized in [LIVE PRODUCTION MODE] with real payment gateway.',
      );
    }

    const payoutClientId =
      this.configService.get<string>('app.payos.payoutClientId') ||
      process.env.PAYOS_PAYOUT_CLIENT_ID ||
      '';
    const payoutApiKey =
      this.configService.get<string>('app.payos.payoutApiKey') ||
      process.env.PAYOS_PAYOUT_API_KEY ||
      '';
    const payoutChecksumKey =
      this.configService.get<string>('app.payos.payoutChecksumKey') ||
      process.env.PAYOS_PAYOUT_CHECKSUM_KEY ||
      '';

    const fixieUrl =
      this.configService.get<string>('app.payos.fixieUrl') ||
      process.env.FIXIE_URL ||
      process.env.PAYOS_PAYOUT_PROXY_URL ||
      '';

    let payoutFetch:
      | ((input: any, init?: any) => Promise<Response>)
      | undefined = undefined;

    if (fixieUrl) {
      try {
        const proxyAgent = new ProxyAgent(fixieUrl);
        payoutFetch = (input: any, init?: any) => {
          return undiciFetch(input, {
            ...init,
            dispatcher: proxyAgent,
          }) as unknown as Promise<Response>;
        };
        this.logger.log(
          '🌐 PayOS Payout outbound proxy (Fixie) enabled with static egress IP.',
        );
      } catch (proxyError: any) {
        this.logger.error(
          `❌ Failed to initialize Fixie ProxyAgent: ${proxyError.message}`,
        );
      }
    }

    if (payoutClientId && payoutApiKey && payoutChecksumKey) {
      this.payosPayoutInstance = new PayOS({
        clientId: payoutClientId,
        apiKey: payoutApiKey,
        checksumKey: payoutChecksumKey,
        ...(payoutFetch ? { fetch: payoutFetch } : {}),
      });
      this.logger.log(
        '💸 PayOS Payout (Chi hộ Bảo Kim) initialized with dedicated credentials.',
      );
    }
  }

  isMockMode(): boolean {
    return this.isMock;
  }

  async createPaymentLink(
    params: CreatePaymentLinkParams,
  ): Promise<PaymentLinkResult> {
    const appUrl =
      this.configService.get<string>('app.corsOrigin') ||
      'http://localhost:3000';
    const cancelUrl = params.cancelUrl || `${appUrl}/bang-gia?status=cancelled`;
    const returnUrl =
      params.returnUrl ||
      `${appUrl}/bang-gia?status=success&orderCode=${params.orderCode}`;

    if (this.isMock || !this.payosInstance) {
      // Mock / Sandbox mode: Generate valid standard VietQR format for testing
      const bankBin = '970423'; // TPBank bin code
      const accountNumber = '0988889999';
      const accountName = 'CONG TY TRO MATE';

      // Standard VietQR Dynamic Image API
      const qrCodeUrl = `https://img.vietqr.io/image/tpbank-${accountNumber}-compact2.png?amount=${params.amount}&addInfo=${encodeURIComponent(
        params.description,
      )}&accountName=${encodeURIComponent(accountName)}`;

      return {
        orderCode: params.orderCode,
        amount: params.amount,
        description: params.description,
        accountNumber,
        accountName,
        bin: bankBin,
        qrCode: qrCodeUrl,
        checkoutUrl: returnUrl,
        paymentLinkId: `mock_link_${params.orderCode}`,
        isMock: true,
      };
    }

    try {
      const response = await this.payosInstance.paymentRequests.create({
        orderCode: params.orderCode,
        amount: params.amount,
        description: params.description.slice(0, 25), // PayOS requires <= 25 chars
        cancelUrl,
        returnUrl,
      });

      // PayOS live trả về chuỗi EMV QR raw (VD: "000201..."), không phải URL ảnh.
      // Cần convert sang URL ảnh QR để frontend hiển thị.
      let qrCodeUrl = response.qrCode;
      if (qrCodeUrl && !qrCodeUrl.startsWith('http')) {
        // Tạo URL ảnh VietQR từ thông tin tài khoản ảo PayOS
        qrCodeUrl = `https://img.vietqr.io/image/${response.bin}-${response.accountNumber}-compact2.png?amount=${response.amount}&addInfo=${encodeURIComponent(response.description)}&accountName=${encodeURIComponent(response.accountName)}`;
      }

      return {
        orderCode: response.orderCode,
        amount: response.amount,
        description: response.description,
        accountNumber: response.accountNumber,
        accountName: response.accountName,
        bin: response.bin,
        qrCode: qrCodeUrl,
        checkoutUrl: response.checkoutUrl,
        paymentLinkId: response.paymentLinkId,
        isMock: false,
      };
    } catch (error: any) {
      this.logger.error(
        `Failed to create PayOS payment link: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  async verifyWebhook(webhookBody: any): Promise<any> {
    if (this.isMock || !this.payosInstance) {
      // Chế độ giả lập không có cổng nào gửi webhook thật và không có khóa để kiểm chữ ký,
      // nên mọi webhook đều bị từ chối. Nạp tiền thử nghiệm đi qua endpoint mock-complete
      // (yêu cầu đăng nhập và đúng chủ giao dịch).
      throw new BadRequestException(
        'Webhook is not accepted while PayOS runs in mock mode',
      );
    }

    return await this.payosInstance.webhooks.verify(webhookBody);
  }

  /**
   * Query PayOS API trực tiếp để kiểm tra trạng thái thanh toán
   * Dùng thay cho webhook khi chạy localhost
   */
  async getPaymentInfo(orderCode: number): Promise<any> {
    if (this.isMock || !this.payosInstance) {
      return null; // Mock mode không có gì để query
    }

    try {
      const info = await this.payosInstance.paymentRequests.get(orderCode);
      return info;
    } catch (error: any) {
      this.logger.warn(`Failed to get payment info for ${orderCode}: ${error.message}`);
      return null;
    }
  }

  /**
   * Phân biệt lỗi chi tiền: cổng trả lời từ chối (HTTP 4xx) nghĩa là chắc chắn chưa chi,
   * có thể hoàn tiền an toàn. Lỗi kết nối, hết thời gian hoặc 5xx là chưa rõ kết quả.
   */
  isDefinitePayoutRejection(error: any): boolean {
    if (error instanceof BadRequestException) return true;
    const status = error?.status;
    return typeof status === 'number' && status >= 400 && status < 500;
  }

  /**
   * Tạo lệnh chi tiền tự động qua PayOS Payout API (Napas 24/7 tức thì)
   */
  async createPayout(params: CreatePayoutParams): Promise<PayoutResult> {
    const toBin = BANK_BIN_MAP[params.bankCode] || '970422';

    const isPayoutMock =
      process.env.PAYOS_PAYOUT_MOCK === 'true' ||
      !this.payosPayoutInstance;

    if (isPayoutMock || !this.payosPayoutInstance) {
      this.logger.log(
        `🧪 [MOCK PAYOUT] Giả lập chi tiền thành công: ${params.referenceId}, ${params.amount} VND tới BIN ${toBin} (${params.toAccountNumber})`,
      );
      return {
        payoutId: `mock_payout_${Date.now()}`,
        referenceId: params.referenceId,
        amount: params.amount,
        status: 'COMPLETED',
      };
    }

    try {
      this.logger.log(
        `🚀 Sending REAL Payout request via PayOS Payout API: ${params.referenceId}, ${params.amount} VND to BIN ${toBin} (${params.toAccountNumber})...`,
      );
      const response = await this.payosPayoutInstance.payouts.create({
        referenceId: params.referenceId,
        amount: params.amount,
        description: params.description.slice(0, 25),
        toBin,
        toAccountNumber: params.toAccountNumber,
      });

      this.logger.log(
        `✅ PayOS Real Payout Success: ID=${response.id}, State=${response.approvalState}`,
      );
      return {
        payoutId: response.id,
        referenceId: response.referenceId,
        amount: params.amount,
        status: response.approvalState || 'PROCESSING',
      };
    } catch (error: any) {
      this.logger.error(`❌ PayOS Payout failed: ${error.message}`, error.stack);
      if (error?.message?.includes('403') || error?.message?.includes('Địa chỉ IP')) {
        throw new BadRequestException(
          `Cổng PayOS từ chối lệnh chi: Địa chỉ IP hiện tại chưa được cấp quyền (Whitelist) trên PayOS. Vui lòng thêm IP vào PayOS Dashboard.`,
        );
      }
      throw error;
    }
  }
}


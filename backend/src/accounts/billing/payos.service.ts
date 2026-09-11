import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PayOS } from '@payos/node';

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

@Injectable()
export class PayosService {
  private readonly logger = new Logger(PayosService.name);
  private payosInstance: PayOS | null = null;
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

      return {
        orderCode: response.orderCode,
        amount: response.amount,
        description: response.description,
        accountNumber: response.accountNumber,
        accountName: response.accountName,
        bin: response.bin,
        qrCode: response.qrCode,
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
      // In mock mode, we accept valid payload structure directly
      return webhookBody?.data || webhookBody;
    }

    return await this.payosInstance.webhooks.verify(webhookBody);
  }
}

import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  PaymentMethod,
  TransactionStatus,
  TransactionType,
  WalletStatus,
} from '@prisma/client';
import { paginate } from '../../common/interfaces/paginated-result.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateDepositDto, TransactionQueryDto } from '../dto/account.dto';
import { PayosService } from './payos.service';

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly payosService: PayosService,
  ) {}

  async wallet(userId: string) {
    let wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) {
      // Auto-create wallet if missing for user
      wallet = await this.prisma.wallet.create({
        data: {
          userId,
          balance: 0,
          status: WalletStatus.ACTIVE,
        },
      });
    }
    return {
      ...wallet,
      balance: Number(wallet.balance),
    };
  }

  async transactions(userId: string, query: TransactionQueryDto) {
    const wallet = await this.prisma.wallet.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!wallet) throw new NotFoundException('Không tìm thấy thông tin ví của bạn');

    const where = { walletId: wallet.id };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.transaction.count({ where }),
    ]);

    // Format items to safely convert BigInt and Decimal for JSON serialization
    const formattedItems = items.map((item) => ({
      ...item,
      amount: Number(item.amount),
      orderCode: item.orderCode ? item.orderCode.toString() : null,
    }));

    return paginate(formattedItems, total, query.page, query.limit);
  }

  /**
   * Tạo giao dịch nạp tiền và tạo liên kết thanh toán / VietQR qua PayOS
   */
  async createDeposit(userId: string, dto: CreateDepositDto) {
    const amount = Math.round(Number(dto.amount));
    if (!amount || amount < 10000) {
      throw new BadRequestException('Số tiền nạp tối thiểu là 10.000 VNĐ');
    }
    if (amount > 50000000) {
      throw new BadRequestException('Số tiền nạp tối đa mỗi lần là 50.000.000 VNĐ');
    }

    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new NotFoundException('Ví người dùng không tồn tại');
    if (wallet.status !== WalletStatus.ACTIVE) {
      throw new BadRequestException('Ví của bạn đang bị khóa, không thể nạp tiền');
    }

    // Sinh mã đơn hàng dạng số nguyên duy nhất (dưới 9007199254740991 để khớp chuẩn PayOS)
    const timestampSuffix = Date.now().toString().slice(-6);
    const randomSuffix = Math.floor(1000 + Math.random() * 9000).toString();
    const orderCodeNum = Number(`${timestampSuffix}${randomSuffix}`);
    const orderCodeBigInt = BigInt(orderCodeNum);
    const referenceCode = `DEP-${orderCodeNum}`;

    // Tạo bản ghi giao dịch PENDING trong Database
    const transaction = await this.prisma.transaction.create({
      data: {
        walletId: wallet.id,
        amount,
        type: TransactionType.DEPOSIT,
        status: TransactionStatus.PENDING,
        paymentMethod: PaymentMethod.QR_PAYMENT,
        referenceCode,
        orderCode: orderCodeBigInt,
      },
    });

    // Tạo link thanh toán / mã VietQR qua PayosService (Dual Mode)
    const paymentResult = await this.payosService.createPaymentLink({
      orderCode: orderCodeNum,
      amount,
      description: `TM${orderCodeNum}`,
    });

    return {
      transactionId: transaction.id,
      orderCode: orderCodeNum.toString(),
      referenceCode,
      amount,
      status: transaction.status,
      accountNumber: paymentResult.accountNumber,
      accountName: paymentResult.accountName,
      bin: paymentResult.bin,
      qrCode: paymentResult.qrCode,
      checkoutUrl: paymentResult.checkoutUrl,
      description: paymentResult.description,
      isMock: paymentResult.isMock,
      createdAt: transaction.createdAt,
    };
  }

  /**
   * Xử lý Webhook gửi từ PayOS Gateway
   */
  async handleWebhook(webhookBody: any) {
    this.logger.log('Receiving PayOS Webhook payload...');
    let webhookData: any;

    try {
      webhookData = await this.payosService.verifyWebhook(webhookBody);
    } catch (err: any) {
      this.logger.error(`Webhook signature verification failed: ${err.message}`);
      throw new BadRequestException('Chữ ký Webhook không hợp lệ');
    }

    if (!webhookData || !webhookData.orderCode) {
      this.logger.warn('Webhook received with no orderCode');
      return { success: false, message: 'Missing orderCode' };
    }

    const orderCodeBigInt = BigInt(webhookData.orderCode);
    const transaction = await this.prisma.transaction.findUnique({
      where: { orderCode: orderCodeBigInt },
    });

    if (!transaction) {
      this.logger.warn(
        `Transaction with orderCode ${webhookData.orderCode} not found in database`,
      );
      return { success: true, message: 'Transaction not found, ignored' };
    }

    // Idempotency: Nếu đã thành công trước đó thì không cộng tiền lại
    if (transaction.status === TransactionStatus.COMPLETED) {
      this.logger.log(
        `Transaction ${transaction.referenceCode} already completed. Skipping.`,
      );
      return { success: true, message: 'Transaction already completed' };
    }

    // Kiểm tra số tiền nhận được
    const paidAmount = Number(webhookData.amount);
    const requiredAmount = Number(transaction.amount);
    if (paidAmount < requiredAmount) {
      this.logger.warn(
        `Payment underpaid: expected ${requiredAmount}, received ${paidAmount}`,
      );
    }

    // Thực thi cộng tiền ví và cập nhật trạng thái trong 1 Transaction toàn vẹn
    await this.prisma.$transaction(async (tx) => {
      await tx.wallet.update({
        where: { id: transaction.walletId },
        data: {
          balance: { increment: transaction.amount },
        },
      });

      await tx.transaction.update({
        where: { id: transaction.id },
        data: {
          status: TransactionStatus.COMPLETED,
          completedAt: new Date(),
          providerTransactionId: String(
            webhookData.paymentLinkId || webhookData.reference || '',
          ),
        },
      });
    });

    this.logger.log(
      `✅ Deposit successful: +${transaction.amount} VND to wallet ${transaction.walletId} (OrderCode: ${webhookData.orderCode})`,
    );

    return {
      success: true,
      message: 'Transaction processed successfully',
    };
  }

  /**
   * Tra cứu trạng thái giao dịch theo orderCode (Phục vụ client polling)
   * Nếu PENDING → tự động query PayOS API để kiểm tra thanh toán và cộng tiền
   */
  async getTransactionStatus(orderCodeStr: string) {
    const orderCodeBigInt = BigInt(orderCodeStr);
    let transaction = await this.prisma.transaction.findUnique({
      where: { orderCode: orderCodeBigInt },
      include: {
        wallet: { select: { id: true, balance: true } },
      },
    });

    if (!transaction) {
      throw new NotFoundException('Không tìm thấy giao dịch với mã này');
    }

    // Nếu vẫn PENDING → chủ động query PayOS API kiểm tra thanh toán
    if (transaction.status === TransactionStatus.PENDING) {
      const paymentInfo = await this.payosService.getPaymentInfo(
        Number(orderCodeStr),
      );

      if (paymentInfo && paymentInfo.status === 'PAID') {
        this.logger.log(
          `🔍 PayOS confirms PAID for OrderCode ${orderCodeStr}. Auto-completing...`,
        );

        // Cộng tiền ví và cập nhật trạng thái (atomic)
        await this.prisma.$transaction(async (tx) => {
          await tx.wallet.update({
            where: { id: transaction!.walletId },
            data: {
              balance: { increment: transaction!.amount },
            },
          });

          await tx.transaction.update({
            where: { id: transaction!.id },
            data: {
              status: TransactionStatus.COMPLETED,
              completedAt: new Date(),
              providerTransactionId: String(
                paymentInfo.id || paymentInfo.paymentLinkId || '',
              ),
            },
          });
        });

        this.logger.log(
          `✅ Auto-deposit: +${transaction.amount} VND to wallet ${transaction.walletId}`,
        );

        // Re-fetch updated data
        transaction = await this.prisma.transaction.findUnique({
          where: { orderCode: orderCodeBigInt },
          include: {
            wallet: { select: { id: true, balance: true } },
          },
        }) as typeof transaction;
      }
    }

    return {
      orderCode: orderCodeStr,
      referenceCode: transaction!.referenceCode,
      amount: Number(transaction!.amount),
      status: transaction!.status,
      completedAt: transaction!.completedAt,
      currentBalance: Number(transaction!.wallet.balance),
    };
  }

  /**
   * Giả lập thanh toán thành công (Phục vụ Test / Mock Mode)
   */
  async simulatePaymentSuccess(orderCodeStr: string) {
    const orderCodeBigInt = BigInt(orderCodeStr);
    const transaction = await this.prisma.transaction.findUnique({
      where: { orderCode: orderCodeBigInt },
    });

    if (!transaction) {
      throw new NotFoundException('Không tìm thấy giao dịch');
    }

    if (transaction.status === TransactionStatus.COMPLETED) {
      return {
        message: 'Giao dịch đã được hoàn tất trước đó',
        status: transaction.status,
      };
    }

    // Kích hoạt xử lý tương đương webhook
    await this.prisma.$transaction(async (tx) => {
      await tx.wallet.update({
        where: { id: transaction.walletId },
        data: {
          balance: { increment: transaction.amount },
        },
      });

      await tx.transaction.update({
        where: { id: transaction.id },
        data: {
          status: TransactionStatus.COMPLETED,
          completedAt: new Date(),
          providerTransactionId: `sim_${Date.now()}`,
        },
      });
    });

    const updatedWallet = await this.prisma.wallet.findUnique({
      where: { id: transaction.walletId },
    });

    this.logger.log(
      `⚡ [SIMULATED] Deposit completed for OrderCode ${orderCodeStr}. New balance: ${updatedWallet?.balance}`,
    );

    return {
      message: 'Giả lập thanh toán thành công',
      orderCode: orderCodeStr,
      status: TransactionStatus.COMPLETED,
      newBalance: Number(updatedWallet?.balance || 0),
    };
  }

  subscriptions(userId: string) {
    return this.prisma.subscription.findMany({
      where: { userId },
      include: { membershipPackage: { include: { benefits: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  listingPackagePurchases(userId: string) {
    return this.prisma.listingPackagePurchase.findMany({
      where: { listing: { posterId: userId } },
      include: {
        listingPackage: true,
        listing: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}

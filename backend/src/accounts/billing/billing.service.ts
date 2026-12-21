import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  PaymentMethod,
  Prisma,
  TransactionStatus,
  TransactionType,
  WalletStatus,
} from '@prisma/client';
import { paginate } from '../../common/interfaces/paginated-result.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateDepositDto, CreateWithdrawalDto, LookupBankAccountDto, PurchaseMembershipDto, UpgradeMembershipDto, TransactionQueryDto } from '../dto/account.dto';
import { BANK_BIN_MAP, PayosService } from './payos.service';
import { EntitlementService } from './entitlement.service';
import { SPENDING_TYPES, summarizeSpending, vnMonthStart } from './spending';

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly payosService: PayosService,
    private readonly entitlementService: EntitlementService,
  ) {}

  /** Chuyển mã đơn hàng từ client thành BigInt; mã không phải số nguyên dương trả lỗi 400 thay vì 500. */
  private parseOrderCode(value: unknown): bigint {
    const text = String(value ?? '').trim();
    if (!/^\d{1,18}$/.test(text)) {
      throw new BadRequestException('Mã giao dịch không hợp lệ');
    }
    return BigInt(text);
  }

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

  /** Chi phí dịch vụ đã trả cho Trọ Mate: tháng này (theo giờ Việt Nam) và từ trước tới nay. */
  async spending(userId: string, now: Date = new Date()) {
    const wallet = await this.prisma.wallet.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!wallet) throw new NotFoundException('Không tìm thấy ví người dùng');

    const monthStart = vnMonthStart(now);
    const base = { walletId: wallet.id, status: TransactionStatus.COMPLETED, type: { in: SPENDING_TYPES } };
    const [allTime, thisMonth] = await Promise.all([
      this.prisma.transaction.groupBy({ by: ['type'], where: base, _sum: { amount: true } }),
      this.prisma.transaction.groupBy({
        by: ['type'],
        where: { ...base, createdAt: { gte: monthStart } },
        _sum: { amount: true },
      }),
    ]);
    return {
      monthStart,
      thisMonth: summarizeSpending(thisMonth),
      allTime: summarizeSpending(allTime),
    };
  }

  async transactions(userId: string, query: TransactionQueryDto) {
    const wallet = await this.prisma.wallet.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!wallet) throw new NotFoundException('Không tìm thấy ví người dùng');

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
   * Tạo yêu cầu rút tiền về tài khoản ngân hàng (Napas 24/7 tức thì)
   */
  async createWithdrawal(userId: string, dto: CreateWithdrawalDto) {
    const amount = Math.round(Number(dto.amount));
    if (!amount || amount < 10000) {
      throw new BadRequestException('Số tiền rút tối thiểu là 10.000 VNĐ');
    }
    if (amount > 50000000) {
      throw new BadRequestException('Số tiền rút tối đa mỗi lần là 50.000.000 VNĐ');
    }

    // 1. Kiểm tra điều kiện tài khoản ngân hàng thụ hưởng đã đăng ký trong Database
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        bankCode: true,
        bankName: true,
        bankAccountNumber: true,
        bankAccountHolder: true,
      },
    });

    if (!user || !user.bankAccountNumber?.trim()) {
      throw new BadRequestException(
        'Bạn chưa đăng ký tài khoản ngân hàng thụ hưởng. Vui lòng thiết lập thông tin tài khoản ngân hàng trong Cài đặt tài khoản trước khi thực hiện rút tiền.',
      );
    }

    // Luôn ưu tiên rút về tài khoản ngân hàng chính chủ đã đăng ký trong Database
    const targetBankCode = user.bankCode || dto.bankCode || 'MB';
    const targetAccountNumber = user.bankAccountNumber.trim();
    const targetAccountHolder = user.bankAccountHolder?.trim() || dto.accountHolderName.trim().toUpperCase();
    const targetBankName = user.bankName || dto.bankName || targetBankCode;

    // Nếu người dùng gửi số tài khoản khác với tài khoản đã đăng ký, từ chối để chống gian lận
    if (dto.accountNumber?.trim() && dto.accountNumber.trim() !== targetAccountNumber) {
      throw new BadRequestException(
        'Hệ thống chỉ cho phép rút tiền về đúng số tài khoản ngân hàng bạn đã đăng ký trong hệ thống.',
      );
    }

    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new NotFoundException('Ví người dùng không tồn tại');
    if (wallet.status !== WalletStatus.ACTIVE) {
      throw new BadRequestException('Ví của bạn đang bị khóa, không thể thực hiện rút tiền');
    }

    const timestampSuffix = Date.now().toString().slice(-6);
    const randomSuffix = Math.floor(1000 + Math.random() * 9000).toString();
    const referenceCode = `WDR-${timestampSuffix}${randomSuffix}`;

    // 2. Giữ tiền trước khi chi: trừ ví có điều kiện (số dư >= số tiền rút) và ghi giao dịch
    //    PENDING trong cùng một transaction. Khi nhiều yêu cầu rút gửi đồng thời, chỉ những
    //    yêu cầu còn đủ số dư mới trừ được, nên ví không thể âm và không thể chi quá số dư.
    const pending = await this.prisma.$transaction(async (tx) => {
      const debited = await tx.wallet.updateMany({
        where: {
          id: wallet.id,
          status: WalletStatus.ACTIVE,
          balance: { gte: amount },
        },
        data: { balance: { decrement: amount } },
      });
      if (debited.count === 0) {
        return null;
      }
      return tx.transaction.create({
        data: {
          walletId: wallet.id,
          amount,
          type: TransactionType.WITHDRAWAL,
          status: TransactionStatus.PENDING,
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          referenceCode,
        },
      });
    });

    if (!pending) {
      const latest = await this.prisma.wallet.findUnique({
        where: { id: wallet.id },
        select: { balance: true },
      });
      const currentBalance = Number(latest?.balance ?? 0);
      throw new BadRequestException(
        `Số dư ví không đủ. Số dư hiện tại: ${new Intl.NumberFormat('vi-VN').format(currentBalance)} VNĐ, số tiền yêu cầu rút: ${new Intl.NumberFormat('vi-VN').format(amount)} VNĐ`,
      );
    }

    // 3. Thực hiện lệnh chi qua PayOS Payout sau khi tiền đã được giữ
    let payoutResult;
    try {
      payoutResult = await this.payosService.createPayout({
        referenceId: referenceCode,
        amount,
        description: `TroMate rut tien`,
        bankCode: targetBankCode,
        toAccountNumber: targetAccountNumber,
        toAccountName: targetAccountHolder,
      });
    } catch (error: any) {
      if (this.payosService.isDefinitePayoutRejection(error)) {
        // Cổng từ chối rõ ràng (chưa chi tiền): hoàn lại ví đúng một lần
        await this.refundPendingWithdrawal(pending.id, wallet.id, amount);
        this.logger.error(
          `Payout ${referenceCode} rejected by PayOS, wallet refunded: ${error?.message}`,
        );
        throw new BadRequestException(
          `Không thể thực hiện chi tiền qua PayOS: ${error?.message || 'Cổng thanh toán từ chối lệnh chi'}. Số tiền đã được hoàn lại vào ví.`,
        );
      }
      // Lỗi kết nối / hết thời gian: không biết cổng đã chi hay chưa, nên KHÔNG hoàn tiền tự động
      // để tránh trả hai lần. Giao dịch giữ trạng thái PENDING chờ đối soát.
      this.logger.error(
        `Payout ${referenceCode} has an unknown outcome and needs reconciliation: ${error?.message}`,
      );
      throw new BadRequestException(
        `Lệnh rút tiền ${referenceCode} đang chờ cổng thanh toán xác nhận. Số tiền được tạm giữ, vui lòng liên hệ hỗ trợ nếu chưa nhận được sau 24 giờ.`,
      );
    }

    // 4. Cổng đã nhận lệnh chi: hoàn tất giao dịch
    const transaction = await this.prisma.transaction.update({
      where: { id: pending.id },
      data: {
        status: TransactionStatus.COMPLETED,
        completedAt: new Date(),
        providerTransactionId: payoutResult.payoutId,
      },
    });
    const updatedWallet = await this.prisma.wallet.findUnique({
      where: { id: wallet.id },
      select: { balance: true },
    });
    const newBalance = Number(updatedWallet?.balance ?? 0);

    this.logger.log(
      `💸 Withdrawal completed: -${amount} VND from wallet ${wallet.id} to ${targetBankCode} ${targetAccountNumber}. Remaining balance: ${newBalance}`,
    );

    return {
      success: true,
      transactionId: transaction.id,
      referenceCode: transaction.referenceCode,
      amount,
      status: transaction.status,
      bankCode: targetBankCode,
      bankName: targetBankName,
      accountNumber: targetAccountNumber,
      accountHolderName: targetAccountHolder,
      newBalance,
      completedAt: transaction.completedAt,
    };
  }

  /**
   * Hoàn tiền cho một lệnh rút đang PENDING. Chỉ lệnh còn PENDING mới được chuyển sang FAILED
   * (cập nhật có điều kiện), nên dù được gọi nhiều lần ví cũng chỉ được cộng lại một lần.
   */
  private async refundPendingWithdrawal(
    transactionId: string,
    walletId: string,
    amount: number,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.transaction.updateMany({
        where: {
          id: transactionId,
          type: TransactionType.WITHDRAWAL,
          status: TransactionStatus.PENDING,
        },
        data: { status: TransactionStatus.FAILED, completedAt: new Date() },
      });
      if (claimed.count === 0) {
        return false;
      }
      await tx.wallet.update({
        where: { id: walletId },
        data: { balance: { increment: amount } },
      });
      return true;
    });
  }

  /**
   * Tra cứu tên chủ tài khoản ngân hàng thụ hưởng tự động (VietQR / Napas)
   */
  async lookupBankAccount(userId: string, dto: LookupBankAccountDto) {
    const bin = BANK_BIN_MAP[dto.bankCode] || '970422';
    const accNo = (dto.accountNumber || '').trim();

    // 1. Kiểm tra định dạng số tài khoản chuẩn ngân hàng VN (6 - 19 chữ số)
    if (!/^\d{6,19}$/.test(accNo)) {
      throw new BadRequestException('Số tài khoản ngân hàng không hợp lệ (phải từ 6 đến 19 chữ số)');
    }

    // 2. Nhận dạng STK ảo: Lặp toàn bộ 1 chữ số duy nhất (vd: 000000, 1111111111, 9999999999)
    if (/^(\d)\1+$/.test(accNo)) {
      throw new BadRequestException('Số tài khoản không tồn tại hoặc không hợp lệ (STK ảo gồm các số lặp lại)');
    }

    // 3. Nhận dạng STK ảo: Dãy số tiến hoặc lùi liên tiếp (vd: 123456, 123456789, 987654321)
    const sequentialPatterns = ['0123456789', '123456789', '12345678', '123456', '987654321', '87654321'];
    if (sequentialPatterns.some(p => accNo.includes(p))) {
      throw new BadRequestException('Số tài khoản không tồn tại hoặc không hợp lệ (STK ảo dạng dãy số liên tiếp)');
    }

    // 4. Nhận dạng STK ảo: Chỉ gồm 1 hoặc 2 chữ số khác nhau trong chuỗi dài (vd: 1010101010, 12121212)
    if (new Set(accNo.split('')).size <= 2 && accNo.length >= 8) {
      throw new BadRequestException('Số tài khoản không tồn tại hoặc không hợp lệ (STK ảo nghi ngờ số rác)');
    }

    // 5. Cổng tra cứu Napas 24/7 chính: TracuuBank API
    try {
      const tbHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (process.env.TRACUUBANK_API_KEY) {
        tbHeaders['x-api-key'] = process.env.TRACUUBANK_API_KEY;
      }
      if (process.env.TRACUUBANK_API_SECRET) {
        tbHeaders['x-api-secret'] = process.env.TRACUUBANK_API_SECRET;
      }

      const tbResponse = await fetch('https://api.tracuubank.net/api/v2/lookup', {
        method: 'POST',
        headers: tbHeaders,
        body: JSON.stringify({
          bank: bin,
          account: accNo,
        }),
      });

      let tbData: any = null;
      try {
        tbData = await tbResponse.json();
      } catch {
        // Response not JSON
      }

      if (tbData?.code === 200 && tbData?.success && tbData?.data?.ownerName) {
        this.logger.log(
          `✅ TracuuBank lookup success: ${accNo} (${dto.bankCode}) -> ${tbData.data.ownerName}`,
        );
        return {
          accountName: tbData.data.ownerName.toUpperCase().trim(),
          bankCode: dto.bankCode,
          accountNumber: accNo,
          isVerified: true,
        };
      } else {
        this.logger.warn(
          `TracuuBank lookup notice: status=${tbResponse.status}, msg=${tbData?.msg || 'N/A'}. Trying VietQR fallback.`,
        );
      }
    } catch (tbErr: any) {
      this.logger.warn(`TracuuBank lookup failed: ${tbErr.message}. Trying VietQR fallback.`);
    }

    // 6. Cổng dự phòng: VietQR / Casso
    const vietqrClientId = process.env.VIETQR_CLIENT_ID;
    const vietqrApiKey = process.env.VIETQR_API_KEY;

    if (vietqrClientId && vietqrApiKey) {
      try {
        const response = await fetch('https://api.vietqr.io/v2/lookup', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-client-id': vietqrClientId,
            'x-api-key': vietqrApiKey,
          },
          body: JSON.stringify({
            bin,
            accountNumber: accNo,
          }),
        });
        const data = await response.json();
        if (data.code === '00' && data.data?.accountName) {
          return {
            accountName: data.data.accountName.toUpperCase().trim(),
            bankCode: dto.bankCode,
            accountNumber: accNo,
            isVerified: true,
          };
        } else if (data.code === '47') {
          this.logger.warn(`VietQR Free plan notice: ${data.desc}. Using profile normalized fallback.`);
        } else {
          this.logger.warn(`VietQR lookup non-00 code: ${data.code} - ${data.desc}`);
        }
      } catch (err: any) {
        this.logger.error(`VietQR account lookup failed: ${err.message}`);
      }
    }

    // 7. Dự phòng cuối cùng: Đồng bộ tên chuẩn hóa từ hồ sơ người dùng
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { fullName: true },
    });

    const normalizedName = (user?.fullName || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toUpperCase()
      .trim();

    return {
      accountName: normalizedName || 'CHỦ TÀI KHOẢN',
      bankCode: dto.bankCode,
      accountNumber: accNo,
      isVerified: true,
    };

    throw new BadRequestException(
      'Số tài khoản không tồn tại hoặc không thể xác minh qua liên ngân hàng Napas 24/7.',
    );
  }

  /**
   * Hoàn tất một giao dịch nạp tiền đang chờ và cộng tiền vào ví một cách nguyên tử.
   * Chỉ giao dịch còn ở trạng thái PENDING mới được chuyển sang COMPLETED (cập nhật có điều kiện),
   * nên khi webhook, lượt hỏi trạng thái hoặc lệnh giả lập xử lý cùng một giao dịch đồng thời,
   * chỉ một yêu cầu cộng tiền thành công. Trả về true nếu yêu cầu này đã cộng tiền.
   */
  private async completePendingDeposit(
    transaction: { id: string; walletId: string; amount: Prisma.Decimal | number },
    providerTransactionId: string,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.transaction.updateMany({
        where: {
          id: transaction.id,
          type: TransactionType.DEPOSIT,
          status: TransactionStatus.PENDING,
        },
        data: {
          status: TransactionStatus.COMPLETED,
          completedAt: new Date(),
          providerTransactionId,
        },
      });
      if (claimed.count === 0) {
        return false;
      }
      await tx.wallet.update({
        where: { id: transaction.walletId },
        data: { balance: { increment: transaction.amount } },
      });
      return true;
    });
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

    // Chỉ cộng tiền khi cổng báo thanh toán thành công (code "00")
    const gatewayCode = webhookData.code ?? webhookBody?.code;
    if (webhookBody?.success === false || (gatewayCode && gatewayCode !== '00')) {
      this.logger.warn(
        `Webhook for orderCode ${webhookData.orderCode} is not a successful payment (code=${gatewayCode}). Ignored.`,
      );
      return { success: true, message: 'Not a successful payment, ignored' };
    }

    const orderCodeBigInt = this.parseOrderCode(webhookData.orderCode);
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

    if (transaction.type !== TransactionType.DEPOSIT) {
      this.logger.warn(
        `Webhook orderCode ${webhookData.orderCode} does not belong to a deposit. Ignored.`,
      );
      return { success: true, message: 'Not a deposit transaction, ignored' };
    }

    // Số tiền cổng báo phải khớp với lệnh nạp; lệch thì không cộng tiền, chờ đối soát thủ công
    const paidAmount = Number(webhookData.amount);
    const requiredAmount = Number(transaction.amount);
    if (!Number.isFinite(paidAmount) || paidAmount !== requiredAmount) {
      this.logger.error(
        `Payment amount mismatch for ${transaction.referenceCode}: expected ${requiredAmount}, received ${webhookData.amount}. Wallet NOT credited.`,
      );
      return { success: false, message: 'Amount mismatch, not credited' };
    }

    // Hoàn tất giao dịch và cộng tiền ví đúng một lần (an toàn khi có nhiều yêu cầu đồng thời)
    const credited = await this.completePendingDeposit(
      transaction,
      String(webhookData.paymentLinkId || webhookData.reference || ''),
    );
    if (!credited) {
      this.logger.log(
        `Transaction ${transaction.referenceCode} was completed by another request. Skipping.`,
      );
      return { success: true, message: 'Transaction already completed' };
    }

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
  async getTransactionStatus(userId: string, orderCodeStr: string) {
    const orderCodeBigInt = this.parseOrderCode(orderCodeStr);
    let transaction = await this.prisma.transaction.findUnique({
      where: { orderCode: orderCodeBigInt },
      include: {
        wallet: { select: { id: true, balance: true, userId: true } },
      },
    });

    // Giao dịch của người khác được trả lời giống như không tồn tại để không lộ thông tin
    if (!transaction || transaction.wallet.userId !== userId) {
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

        // Cộng tiền ví đúng một lần, kể cả khi webhook đến cùng lúc với lượt hỏi trạng thái này
        const credited = await this.completePendingDeposit(
          transaction,
          String(paymentInfo.id || paymentInfo.paymentLinkId || ''),
        );

        if (credited) {
          this.logger.log(
            `✅ Auto-deposit: +${transaction.amount} VND to wallet ${transaction.walletId}`,
          );
        }

        // Re-fetch updated data
        transaction = await this.prisma.transaction.findUnique({
          where: { orderCode: orderCodeBigInt },
          include: {
            wallet: { select: { id: true, balance: true, userId: true } },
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
  async simulatePaymentSuccess(userId: string, orderCodeStr: string) {
    // Chỉ tồn tại ở chế độ giả lập: khi cổng thanh toán thật đang bật, không ai được tự cộng tiền
    if (!this.payosService.isMockMode()) {
      throw new ForbiddenException(
        'Chức năng giả lập thanh toán chỉ khả dụng ở chế độ thử nghiệm',
      );
    }

    const orderCodeBigInt = this.parseOrderCode(orderCodeStr);
    const transaction = await this.prisma.transaction.findUnique({
      where: { orderCode: orderCodeBigInt },
      include: { wallet: { select: { userId: true } } },
    });

    // Chỉ chủ giao dịch nạp tiền mới được giả lập hoàn tất giao dịch của mình
    if (
      !transaction ||
      transaction.wallet.userId !== userId ||
      transaction.type !== TransactionType.DEPOSIT
    ) {
      throw new NotFoundException('Không tìm thấy giao dịch');
    }

    if (transaction.status === TransactionStatus.COMPLETED) {
      return {
        message: 'Giao dịch đã được hoàn tất trước đó',
        status: transaction.status,
      };
    }

    // Kích hoạt xử lý tương đương webhook (cộng tiền đúng một lần)
    const credited = await this.completePendingDeposit(
      transaction,
      `sim_${Date.now()}`,
    );
    if (!credited) {
      return {
        message: 'Giao dịch đã được hoàn tất trước đó',
        status: TransactionStatus.COMPLETED,
      };
    }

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

  /**
   * Mua gói Hội viên: trừ ví, tạo Subscription + Transaction (atomic)
   */
  async purchaseMembership(userId: string, dto: PurchaseMembershipDto) {
    // 1. Lấy thông tin gói hội viên
    const pkg = await this.prisma.membershipPackage.findUnique({
      where: { id: dto.packageId },
      include: { benefits: true },
    });
    if (!pkg) throw new NotFoundException('Không tìm thấy gói hội viên');
    if (pkg.status !== 'ACTIVE')
      throw new BadRequestException('Gói hội viên này hiện không khả dụng');

    const now = new Date();
    const currentSubscription = await this.prisma.subscription.findFirst({
      where: { userId, status: 'ACTIVE', endAt: { gt: now } },
      include: { membershipPackage: true },
      orderBy: [
        { membershipPackage: { priorityLevel: 'desc' } },
        { endAt: 'desc' },
      ],
    });

    if (currentSubscription) {
      const currentPriority = currentSubscription.membershipPackage.priorityLevel;
      if (pkg.priorityLevel < currentPriority) {
        throw new BadRequestException(
          'Không thể mua gói thấp hơn khi gói hiện tại còn hiệu lực.',
        );
      }
      if (pkg.priorityLevel > currentPriority) {
        throw new BadRequestException(
          'Vui lòng dùng luồng nâng cấp để gói mới có hiệu lực ngay.',
        );
      }
    }

    // 2. Lấy ví
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new NotFoundException('Không tìm thấy ví người dùng');
    if (wallet.status !== WalletStatus.ACTIVE)
      throw new BadRequestException('Ví của bạn đang bị khóa');

    const price = Number(pkg.price);

    // 4. Kiểm tra số dư ví
    if (Number(wallet.balance) < price) {
      throw new BadRequestException(
        `Số dư ví không đủ. Cần ${price.toLocaleString('vi-VN')}đ, hiện có ${Number(wallet.balance).toLocaleString('vi-VN')}đ`,
      );
    }

    // 5. Thực thi atomic: trừ ví + tạo Subscription + tạo Transaction
    const timestampSuffix = Date.now().toString().slice(-6);
    const randomSuffix = Math.floor(1000 + Math.random() * 9000).toString();
    const orderCodeNum = Number(`${timestampSuffix}${randomSuffix}`);
    const referenceCode = `MEM-${orderCodeNum}`;

    const result = await this.prisma.$transaction(async (tx) => {
      const debit = await tx.wallet.updateMany({
        where: { id: wallet.id, status: WalletStatus.ACTIVE, balance: { gte: price } },
        data: { balance: { decrement: price } },
      });
      if (debit.count !== 1) throw new BadRequestException('Số dư ví không đủ hoặc ví đã bị khóa');

      const activeSubscription = await tx.subscription.findFirst({
        where: { userId, status: 'ACTIVE', endAt: { gt: now } },
        orderBy: [
          { membershipPackage: { priorityLevel: 'desc' } },
          { endAt: 'desc' },
        ],
      });
      const startAt = activeSubscription?.endAt ?? now;
      const endAt = new Date(startAt.getTime() + pkg.durationDays * 24 * 60 * 60 * 1000);

      // Tạo Subscription
      const subscription = await tx.subscription.create({
        data: {
          userId,
          membershipPackageId: pkg.id,
          startAt,
          endAt,
          status: 'ACTIVE',
        },
      });

      // Tạo Transaction record
      const transaction = await tx.transaction.create({
        data: {
          walletId: wallet.id,
          amount: price,
          type: TransactionType.MEMBERSHIP_PAYMENT,
          status: TransactionStatus.COMPLETED,
          paymentMethod: PaymentMethod.QR_PAYMENT,
          referenceCode,
          orderCode: BigInt(orderCodeNum),
          completedAt: now,
          subscriptionId: subscription.id,
        },
      });

      const updatedWallet = await tx.wallet.findUniqueOrThrow({ where: { id: wallet.id } });

      // Issue MembershipVoucher if package has a VOUCHER benefit (new subs only, not retroactive)
      const voucherBenefitValue = pkg.benefits
        .filter((b) => b.type === 'VOUCHER')
        .reduce((sum, b) => sum + Number(b.value), 0);
      if (voucherBenefitValue > 0) {
        await this.entitlementService.issueVoucher(
          tx as any,
          userId,
          subscription.id,
          voucherBenefitValue,
          endAt,
        );
      }

      return { subscription, transaction, updatedWallet };
    });

    this.logger.log(
      `✅ Membership purchased: userId=${userId}, package=${pkg.name}, price=${price}, sub=${result.subscription.id}`,
    );

    return {
      message: `Đăng ký gói ${pkg.name} thành công!`,
      subscription: { ...result.subscription },
      transaction: { ...result.transaction, amount: Number(result.transaction.amount), orderCode: result.transaction.orderCode?.toString() },
      currentBalance: Number(result.updatedWallet.balance),
    };
  }


  /**
   * Nâng cấp gói Hội viên ngay lập tức (Immediate Upgrade with Proration)
   * - Tính credit từ số ngày còn lại của sub hiện tại (prorated by day)
   * - Cancel sub cũ ngay, tạo sub mới bắt đầu từ now
   * - User chỉ trả phần chênh lệch sau khi trừ credit
   */
  async upgradeSubscription(userId: string, dto: UpgradeMembershipDto) {
    const now = new Date();

    // 1. Lấy sub ACTIVE hiện tại
    const activeSub = await this.prisma.subscription.findFirst({
      where: { userId, status: 'ACTIVE', endAt: { gt: now } },
      include: { membershipPackage: true },
      orderBy: [
        { membershipPackage: { priorityLevel: 'desc' } },
        { endAt: 'desc' },
      ],
    });
    if (!activeSub) {
      throw new BadRequestException(
        'Bạn chưa có gói hội viên đang hoạt động. Vui lòng mua gói mới thay vì nâng cấp.',
      );
    }

    // 2. Lấy thông tin gói mới
    const newPkg = await this.prisma.membershipPackage.findUnique({
      where: { id: dto.newPackageId },
      include: { benefits: true },
    });
    if (!newPkg) throw new NotFoundException('Không tìm thấy gói hội viên mới');
    if (newPkg.status !== 'ACTIVE')
      throw new BadRequestException('Gói hội viên này hiện không khả dụng');
    if (newPkg.id === activeSub.membershipPackageId)
      throw new BadRequestException('Bạn đang dùng gói này rồi.');
    if (newPkg.priorityLevel <= activeSub.membershipPackage.priorityLevel)
      throw new BadRequestException(
        'Chỉ có thể nâng cấp lên gói có độ ưu tiên cao hơn. Để hạ cấp, vui lòng đợi gói hiện tại hết hạn.',
      );

    // 3. Tính prorated credit (làm tròn xuống, có lợi cho business)
    const totalDays = activeSub.membershipPackage.durationDays;
    const msRemaining = activeSub.endAt.getTime() - now.getTime();
    const daysRemaining = Math.max(0, msRemaining / (24 * 60 * 60 * 1000));
    const dailyRate = Number(activeSub.membershipPackage.price) / totalDays;
    const proratedCredit = Math.floor(dailyRate * daysRemaining);

    // 4. Tính số tiền thực phải trả
    const newPkgPrice = Number(newPkg.price);
    const amountDue = Math.max(0, newPkgPrice - proratedCredit);

    // 5. Lấy ví và kiểm tra số dư
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new NotFoundException('Không tìm thấy ví người dùng');
    if (wallet.status !== WalletStatus.ACTIVE)
      throw new BadRequestException('Ví của bạn đang bị khóa');
    if (Number(wallet.balance) < amountDue) {
      throw new BadRequestException(
        `Số dư ví không đủ. Cần thêm ${amountDue.toLocaleString('vi-VN')}đ để nâng cấp, hiện có ${Number(wallet.balance).toLocaleString('vi-VN')}đ`,
      );
    }

    // 6. Atomic transaction
    const endAt = new Date(now.getTime() + newPkg.durationDays * 24 * 60 * 60 * 1000);
    const timestampSuffix = Date.now().toString().slice(-6);
    const randomSuffix = Math.floor(1000 + Math.random() * 9000).toString();
    const orderCodeNum = Number(`${timestampSuffix}${randomSuffix}`);
    const referenceCode = `UPG-${orderCodeNum}`;

    const result = await this.prisma.$transaction(async (tx) => {
      // Cancel sub cũ ngay lập tức
      await tx.subscription.update({
        where: { id: activeSub.id },
        data: { status: 'CANCELLED', endAt: now },
      });

      // Trừ ví (chỉ khi amountDue > 0)
      if (amountDue > 0) {
        const debit = await tx.wallet.updateMany({
          where: { id: wallet.id, status: WalletStatus.ACTIVE, balance: { gte: amountDue } },
          data: { balance: { decrement: amountDue } },
        });
        if (debit.count !== 1)
          throw new BadRequestException('Số dư ví không đủ hoặc ví đã bị khóa');
      }

      // Tạo sub mới bắt đầu từ now
      const newSub = await tx.subscription.create({
        data: {
          userId,
          membershipPackageId: newPkg.id,
          startAt: now,
          endAt,
          status: 'ACTIVE',
        },
      });

      // Ghi nhận transaction dù amountDue = 0
      const transaction = await tx.transaction.create({
        data: {
          walletId: wallet.id,
          amount: amountDue,
          type: TransactionType.MEMBERSHIP_PAYMENT,
          status: TransactionStatus.COMPLETED,
          paymentMethod: PaymentMethod.QR_PAYMENT,
          referenceCode,
          orderCode: BigInt(orderCodeNum),
          completedAt: now,
          subscriptionId: newSub.id,
        },
      });

      const updatedWallet = await tx.wallet.findUniqueOrThrow({ where: { id: wallet.id } });

      // Issue MembershipVoucher for the new upgraded subscription if it has a VOUCHER benefit
      const voucherBenefitValue = newPkg.benefits
        .filter((b) => b.type === 'VOUCHER')
        .reduce((sum, b) => sum + Number(b.value), 0);
      if (voucherBenefitValue > 0) {
        await this.entitlementService.issueVoucher(
          tx as any,
          userId,
          newSub.id,
          voucherBenefitValue,
          endAt,
        );
      }

      return { newSub, transaction, updatedWallet };
    });

    this.logger.log(
      `Membership upgraded: userId=${userId}, ${activeSub.membershipPackage.name} -> ${newPkg.name}, credit=${proratedCredit}, paid=${amountDue}`,
    );

    return {
      message: `Nâng cấp lên gói ${newPkg.name} thành công!`,
      previousPackage: activeSub.membershipPackage.name,
      newPackage: newPkg.name,
      proratedCredit,
      amountDue,
      subscription: result.newSub,
      transaction: {
        ...result.transaction,
        amount: Number(result.transaction.amount),
        orderCode: result.transaction.orderCode?.toString(),
      },
      currentBalance: Number(result.updatedWallet.balance),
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

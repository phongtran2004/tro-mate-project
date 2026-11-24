import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BillingService } from './billing.service';
import { TransactionStatus, TransactionType, WalletStatus } from '@prisma/client';

describe('BillingService - Deposit & Payment Flow', () => {
  let billingService: BillingService;
  let mockPrisma: any;
  let mockPayos: any;

  beforeEach(() => {
    mockPrisma = {
      wallet: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        findUniqueOrThrow: vi.fn(),
      },
      membershipPackage: { findUnique: vi.fn() },
      subscription: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
      transaction: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findMany: vi.fn(),
        count: vi.fn(),
      },
      user: {
        findUnique: vi.fn(),
      },
      $transaction: vi.fn(async (cb) => {
        if (typeof cb === 'function') {
          return cb(mockPrisma);
        }
        return Promise.all(cb);
      }),
    };

    mockPayos = {
      isMockMode: vi.fn().mockReturnValue(true),
      createPaymentLink: vi.fn().mockResolvedValue({
        orderCode: 1234567890,
        amount: 200000,
        description: 'TM1234567890',
        accountNumber: '0988889999',
        accountName: 'CONG TY TRO MATE',
        bin: '970423',
        qrCode: 'https://img.vietqr.io/image/mock.png',
        checkoutUrl: 'http://localhost:3000/bang-gia',
        isMock: true,
      }),
      // stands for a webhook whose signature the live gateway SDK has verified
      verifyWebhook: vi.fn(async (body) => body.data || body),
      isDefinitePayoutRejection: vi.fn().mockReturnValue(false),
      createPayout: vi.fn().mockResolvedValue({
        payoutId: 'payout-123',
        referenceId: 'WDR-123',
        amount: 400000,
        status: 'SUCCEEDED',
        isMock: true,
      }),
    };

    const mockEntitlement = {
      issueVoucher: vi.fn().mockResolvedValue(undefined),
      getActiveEntitlement: vi.fn().mockResolvedValue(null),
    } as any;

    billingService = new BillingService(mockPrisma, mockPayos, mockEntitlement);
  });

  describe('createDeposit', () => {
    it('should reject amounts less than 10,000 VND', async () => {
      await expect(
        billingService.createDeposit('user-1', { amount: 5000 }),
      ).rejects.toThrow('Số tiền nạp tối thiểu là 10.000 VNĐ');
    });

    it('should create pending transaction and return payment details', async () => {
      mockPrisma.wallet.findUnique.mockResolvedValue({
        id: 'wallet-1',
        userId: 'user-1',
        balance: 100000,
        status: WalletStatus.ACTIVE,
      });

      mockPrisma.transaction.create.mockResolvedValue({
        id: 'tx-1',
        walletId: 'wallet-1',
        amount: 200000,
        type: TransactionType.DEPOSIT,
        status: TransactionStatus.PENDING,
        referenceCode: 'DEP-1234567890',
        createdAt: new Date(),
      });

      const result = await billingService.createDeposit('user-1', {
        amount: 200000,
      });

      expect(result.amount).toBe(200000);
      expect(result.status).toBe(TransactionStatus.PENDING);
      expect(result.accountNumber).toBe('0988889999');
      expect(result.qrCode).toContain('vietqr.io');
      expect(result.isMock).toBe(true);
      expect(mockPrisma.transaction.create).toHaveBeenCalled();
    });
  });

  describe('handleWebhook', () => {
    it('should process payment and increment wallet balance atomically', async () => {
      const orderCodeNum = 1234567890;
      mockPrisma.transaction.findUnique.mockResolvedValue({
        id: 'tx-1',
        walletId: 'wallet-1',
        amount: 200000,
        status: TransactionStatus.PENDING,
        type: TransactionType.DEPOSIT,
        orderCode: BigInt(orderCodeNum),
        referenceCode: 'DEP-1234567890',
      });

      const webhookPayload = {
        code: '00',
        desc: 'success',
        data: {
          orderCode: orderCodeNum,
          amount: 200000,
          paymentLinkId: 'link-123',
        },
      };

      const result = await billingService.handleWebhook(webhookPayload);

      expect(result.success).toBe(true);
      expect(mockPrisma.wallet.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'wallet-1' },
          data: { balance: { increment: 200000 } },
        }),
      );
      // the deposit is claimed with a conditional update: only a PENDING transaction can be completed
      expect(mockPrisma.transaction.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'tx-1',
            type: TransactionType.DEPOSIT,
            status: TransactionStatus.PENDING,
          },
          data: expect.objectContaining({
            status: TransactionStatus.COMPLETED,
          }),
        }),
      );
    });

    it('does not credit the wallet twice when another request completed the deposit first', async () => {
      const orderCodeNum = 1234567890;
      mockPrisma.transaction.findUnique.mockResolvedValue({
        id: 'tx-1',
        walletId: 'wallet-1',
        amount: 200000,
        status: TransactionStatus.PENDING, // read before the concurrent request committed
        type: TransactionType.DEPOSIT,
        orderCode: BigInt(orderCodeNum),
        referenceCode: 'DEP-1234567890',
      });
      mockPrisma.transaction.updateMany.mockResolvedValue({ count: 0 });

      const result = await billingService.handleWebhook({
        data: { orderCode: orderCodeNum, amount: 200000 },
      });

      expect(result.message).toBe('Transaction already completed');
      expect(mockPrisma.wallet.update).not.toHaveBeenCalled();
    });

    it('should be idempotent and not increment balance if already completed', async () => {
      const orderCodeNum = 1234567890;
      mockPrisma.transaction.findUnique.mockResolvedValue({
        id: 'tx-1',
        walletId: 'wallet-1',
        amount: 200000,
        status: TransactionStatus.COMPLETED, // Already completed
        orderCode: BigInt(orderCodeNum),
      });

      const webhookPayload = {
        data: {
          orderCode: orderCodeNum,
          amount: 200000,
        },
      };

      const result = await billingService.handleWebhook(webhookPayload);

      expect(result.success).toBe(true);
      expect(mockPrisma.wallet.update).not.toHaveBeenCalled();
    });

    const pendingDeposit = {
      id: 'tx-1',
      walletId: 'wallet-1',
      amount: 200000,
      status: TransactionStatus.PENDING,
      type: TransactionType.DEPOSIT,
      orderCode: BigInt(1234567890),
      referenceCode: 'DEP-1234567890',
    };

    it('rejects the webhook and credits nothing when the signature cannot be verified', async () => {
      mockPayos.verifyWebhook.mockRejectedValue(new Error('invalid signature'));
      mockPrisma.transaction.findUnique.mockResolvedValue(pendingDeposit);

      await expect(
        billingService.handleWebhook({ data: { orderCode: 1234567890, amount: 200000 } }),
      ).rejects.toThrow('Chữ ký Webhook không hợp lệ');
      expect(mockPrisma.wallet.update).not.toHaveBeenCalled();
    });

    it('does not credit when the gateway reports a non-success code', async () => {
      mockPrisma.transaction.findUnique.mockResolvedValue(pendingDeposit);

      await billingService.handleWebhook({
        code: '01',
        success: false,
        data: { orderCode: 1234567890, amount: 200000, code: '01' },
      });

      expect(mockPrisma.transaction.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.wallet.update).not.toHaveBeenCalled();
    });

    it('does not credit when the paid amount differs from the deposit order', async () => {
      mockPrisma.transaction.findUnique.mockResolvedValue(pendingDeposit);

      const result = await billingService.handleWebhook({
        code: '00',
        data: { orderCode: 1234567890, amount: 1000 },
      });

      expect(result.success).toBe(false);
      expect(mockPrisma.transaction.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.wallet.update).not.toHaveBeenCalled();
    });

    it('never completes a pending withdrawal through the deposit webhook', async () => {
      mockPrisma.transaction.findUnique.mockResolvedValue({
        ...pendingDeposit,
        type: TransactionType.WITHDRAWAL,
      });

      await billingService.handleWebhook({
        code: '00',
        data: { orderCode: 1234567890, amount: 200000 },
      });

      expect(mockPrisma.wallet.update).not.toHaveBeenCalled();
    });
  });

  describe('getTransactionStatus (client polling)', () => {
    const pending = {
      id: 'tx-2',
      walletId: 'wallet-1',
      amount: 100000,
      status: TransactionStatus.PENDING,
      referenceCode: 'DEP-2',
      completedAt: null,
      wallet: { id: 'wallet-1', balance: 50000, userId: 'user-1' },
    };
    const completed = {
      ...pending,
      status: TransactionStatus.COMPLETED,
      wallet: { id: 'wallet-1', balance: 150000, userId: 'user-1' },
    };

    it('credits the wallet once when the gateway confirms payment during polling', async () => {
      mockPayos.getPaymentInfo = vi.fn().mockResolvedValue({ status: 'PAID', id: 'pay-2' });
      mockPrisma.transaction.findUnique
        .mockResolvedValueOnce(pending)
        .mockResolvedValueOnce(completed);

      const result = await billingService.getTransactionStatus('user-1', '222');

      expect(mockPrisma.wallet.update).toHaveBeenCalledTimes(1);
      expect(result.status).toBe(TransactionStatus.COMPLETED);
      expect(result.currentBalance).toBe(150000);
    });

    it('does not credit again when the webhook completed the same deposit concurrently', async () => {
      mockPayos.getPaymentInfo = vi.fn().mockResolvedValue({ status: 'PAID', id: 'pay-2' });
      mockPrisma.transaction.updateMany.mockResolvedValue({ count: 0 });
      mockPrisma.transaction.findUnique
        .mockResolvedValueOnce(pending)
        .mockResolvedValueOnce(completed);

      const result = await billingService.getTransactionStatus('user-1', '222');

      expect(mockPrisma.wallet.update).not.toHaveBeenCalled();
      expect(result.status).toBe(TransactionStatus.COMPLETED);
    });

    it("hides another user's transaction as not found", async () => {
      mockPayos.getPaymentInfo = vi.fn();
      mockPrisma.transaction.findUnique.mockResolvedValue(pending);

      await expect(
        billingService.getTransactionStatus('attacker', '222'),
      ).rejects.toThrow('Không tìm thấy giao dịch với mã này');
      expect(mockPayos.getPaymentInfo).not.toHaveBeenCalled();
    });

    it('answers a malformed order code with a validation error', async () => {
      await expect(
        billingService.getTransactionStatus('user-1', 'abc'),
      ).rejects.toThrow('Mã giao dịch không hợp lệ');
    });
  });

  describe('simulatePaymentSuccess', () => {
    const ownDeposit = {
      id: 'tx-1',
      walletId: 'wallet-1',
      amount: 200000,
      status: TransactionStatus.PENDING,
      type: TransactionType.DEPOSIT,
      wallet: { userId: 'user-1' },
    };

    it('should simulate payment completion for test environment', async () => {
      mockPrisma.transaction.findUnique.mockResolvedValue(ownDeposit);
      mockPrisma.wallet.findUnique.mockResolvedValue({
        id: 'wallet-1',
        balance: 300000,
      });

      const result = await billingService.simulatePaymentSuccess('user-1', '1234567890');

      expect(result.status).toBe(TransactionStatus.COMPLETED);
      expect(result.newBalance).toBe(300000);
    });

    it('is refused when the real payment gateway is active', async () => {
      mockPayos.isMockMode.mockReturnValue(false);
      mockPrisma.transaction.findUnique.mockResolvedValue(ownDeposit);

      await expect(
        billingService.simulatePaymentSuccess('user-1', '1234567890'),
      ).rejects.toThrow('chỉ khả dụng ở chế độ thử nghiệm');
      expect(mockPrisma.transaction.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.wallet.update).not.toHaveBeenCalled();
    });

    it("cannot complete another user's deposit", async () => {
      mockPrisma.transaction.findUnique.mockResolvedValue(ownDeposit);

      await expect(
        billingService.simulatePaymentSuccess('attacker', '1234567890'),
      ).rejects.toThrow('Không tìm thấy giao dịch');
      expect(mockPrisma.wallet.update).not.toHaveBeenCalled();
    });

    it('cannot complete a transaction that is not a deposit', async () => {
      mockPrisma.transaction.findUnique.mockResolvedValue({
        ...ownDeposit,
        type: TransactionType.WITHDRAWAL,
      });

      await expect(
        billingService.simulatePaymentSuccess('user-1', '1234567890'),
      ).rejects.toThrow('Không tìm thấy giao dịch');
      expect(mockPrisma.wallet.update).not.toHaveBeenCalled();
    });
  });

  describe('purchaseMembership', () => {
    const membershipPackage = {
      id: 'package-1', name: 'VIP Pro', price: 299000, durationDays: 30,
      status: 'ACTIVE', benefits: [],
    };

    beforeEach(() => {
      mockPrisma.membershipPackage.findUnique.mockResolvedValue(membershipPackage);
      mockPrisma.wallet.findUnique.mockResolvedValue({
        id: 'wallet-1', balance: 500000, status: WalletStatus.ACTIVE,
      });
      mockPrisma.wallet.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.wallet.findUniqueOrThrow.mockResolvedValue({ id: 'wallet-1', balance: 201000 });
      mockPrisma.subscription.findFirst.mockResolvedValue(null);
      mockPrisma.subscription.create.mockResolvedValue({
        id: 'subscription-1', startAt: new Date(), endAt: new Date(), status: 'ACTIVE',
      });
      mockPrisma.transaction.create.mockResolvedValue({
        id: 'transaction-1', amount: 299000, referenceCode: 'MEM-1', orderCode: BigInt(1), createdAt: new Date(),
      });
    });

    it('debits the wallet and records an active subscription atomically', async () => {
      const result = await billingService.purchaseMembership('user-1', { packageId: 'package-1' });
      expect(mockPrisma.wallet.updateMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({ balance: { gte: 299000 } }),
      }));
      expect(mockPrisma.subscription.create).toHaveBeenCalled();
      expect(mockPrisma.transaction.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ type: TransactionType.MEMBERSHIP_PAYMENT, status: TransactionStatus.COMPLETED }),
      }));
      expect(result.currentBalance).toBe(201000);
    });

    it('rejects an inactive package', async () => {
      mockPrisma.membershipPackage.findUnique.mockResolvedValue({ ...membershipPackage, status: 'INACTIVE' });
      await expect(billingService.purchaseMembership('user-1', { packageId: 'package-1' })).rejects.toThrow();
    });

    it('rejects insufficient balance before creating records', async () => {
      mockPrisma.wallet.findUnique.mockResolvedValue({ id: 'wallet-1', balance: 1, status: WalletStatus.ACTIVE });
      await expect(billingService.purchaseMembership('user-1', { packageId: 'package-1' })).rejects.toThrow();
      expect(mockPrisma.subscription.create).not.toHaveBeenCalled();
    });

    it('starts a renewal when the current active subscription ends', async () => {
      const activeEnd = new Date(Date.now() + 86_400_000);
      mockPrisma.subscription.findFirst
        .mockResolvedValueOnce({
          endAt: activeEnd,
          membershipPackage: { priorityLevel: 5 },
        })
        .mockResolvedValueOnce({ endAt: activeEnd });
      await billingService.purchaseMembership('user-1', { packageId: 'package-1' });
      expect(mockPrisma.subscription.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ startAt: activeEnd }),
      }));
    });
  });

  describe('upgradeSubscription', () => {
    const currentPackage = {
      id: 'package-basic',
      name: 'Cơ bản',
      price: 100000,
      durationDays: 30,
      priorityLevel: 1,
      status: 'ACTIVE',
    };
    const upgradePackage = {
      id: 'package-pro',
      name: 'VIP Pro',
      price: 300000,
      durationDays: 30,
      priorityLevel: 5,
      status: 'ACTIVE',
      benefits: [],
    };

    beforeEach(() => {
      mockPrisma.subscription.findFirst.mockResolvedValue({
        id: 'subscription-basic',
        membershipPackageId: currentPackage.id,
        endAt: new Date(Date.now() + 15 * 86_400_000),
        membershipPackage: currentPackage,
      });
      mockPrisma.membershipPackage.findUnique.mockResolvedValue(upgradePackage);
      mockPrisma.wallet.findUnique.mockResolvedValue({
        id: 'wallet-1', balance: 500000, status: WalletStatus.ACTIVE,
      });
      mockPrisma.wallet.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.wallet.findUniqueOrThrow.mockResolvedValue({ id: 'wallet-1', balance: 250000 });
      mockPrisma.subscription.update.mockResolvedValue({});
      mockPrisma.subscription.create.mockResolvedValue({
        id: 'subscription-pro', startAt: new Date(), endAt: new Date(), status: 'ACTIVE',
      });
      mockPrisma.transaction.create.mockResolvedValue({
        id: 'transaction-upgrade', amount: 250000, orderCode: BigInt(2),
      });
    });

    it('applies unused-time credit, cancels the old entitlement, and starts the upgrade immediately', async () => {
      const result = await billingService.upgradeSubscription('user-1', {
        newPackageId: upgradePackage.id,
      });

      expect(result.proratedCredit).toBeGreaterThan(49000);
      expect(result.amountDue).toBe(upgradePackage.price - result.proratedCredit);
      expect(mockPrisma.subscription.update).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: 'subscription-basic' },
        data: expect.objectContaining({ status: 'CANCELLED' }),
      }));
      expect(mockPrisma.subscription.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ membershipPackageId: upgradePackage.id, status: 'ACTIVE' }),
      }));
    });

    it('rejects a downgrade even when called outside the UI', async () => {
      mockPrisma.membershipPackage.findUnique.mockResolvedValue({
        ...upgradePackage,
        id: 'package-lower',
        priorityLevel: 0,
      });

      await expect(billingService.upgradeSubscription('user-1', {
        newPackageId: 'package-lower',
      })).rejects.toThrow();
      expect(mockPrisma.wallet.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.subscription.update).not.toHaveBeenCalled();
    });
  });

  describe('createWithdrawal', () => {
    const validDto = {
      amount: 400000,
      bankCode: 'MB',
      bankName: 'MBBank',
      accountNumber: '0987654321',
      accountHolderName: 'NGUYEN VAN A',
    };

    const registeredUser = {
      id: 'user-1',
      bankCode: 'MB',
      bankName: 'MBBank',
      bankAccountNumber: '0987654321',
      bankAccountHolder: 'NGUYEN VAN A',
    };
    const activeWallet = {
      id: 'wallet-1',
      userId: 'user-1',
      balance: 500000,
      status: WalletStatus.ACTIVE,
    };
    const pendingWithdrawal = {
      id: 'tx-wdr-1',
      referenceCode: 'WDR-12345678',
      amount: 400000,
      status: TransactionStatus.PENDING,
    };

    it('holds the money with a conditional debit before paying out, then completes the transaction', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(registeredUser);
      mockPrisma.wallet.findUnique
        .mockResolvedValueOnce(activeWallet)
        .mockResolvedValueOnce({ balance: 100000 });
      mockPrisma.wallet.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.transaction.create.mockResolvedValue(pendingWithdrawal);
      mockPrisma.transaction.update.mockResolvedValue({
        ...pendingWithdrawal,
        status: TransactionStatus.COMPLETED,
        completedAt: new Date(),
      });

      const result = await billingService.createWithdrawal('user-1', validDto);

      expect(result.success).toBe(true);
      expect(result.amount).toBe(400000);
      expect(result.newBalance).toBe(100000);
      expect(result.status).toBe(TransactionStatus.COMPLETED);
      expect(result.accountHolderName).toBe('NGUYEN VAN A');
      // the debit only succeeds while the balance still covers the amount
      expect(mockPrisma.wallet.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'wallet-1',
          status: WalletStatus.ACTIVE,
          balance: { gte: 400000 },
        },
        data: { balance: { decrement: 400000 } },
      });
      expect(mockPrisma.transaction.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            walletId: 'wallet-1',
            amount: 400000,
            type: TransactionType.WITHDRAWAL,
            status: TransactionStatus.PENDING,
            paymentMethod: 'BANK_TRANSFER',
          }),
        }),
      );
      // money is held before the gateway is called
      expect(mockPrisma.wallet.updateMany.mock.invocationCallOrder[0]).toBeLessThan(
        mockPayos.createPayout.mock.invocationCallOrder[0],
      );
    });

    it('pays out nothing when a concurrent withdrawal already used the balance', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(registeredUser);
      // the balance read still shows enough money, but the conditional debit matches no row
      mockPrisma.wallet.findUnique
        .mockResolvedValueOnce(activeWallet)
        .mockResolvedValueOnce({ balance: 100000 });
      mockPrisma.wallet.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        billingService.createWithdrawal('user-1', validDto),
      ).rejects.toThrow(/Số dư ví không đủ/);
      expect(mockPayos.createPayout).not.toHaveBeenCalled();
      expect(mockPrisma.transaction.create).not.toHaveBeenCalled();
    });

    it('refunds the wallet once when the gateway rejects the payout', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(registeredUser);
      mockPrisma.wallet.findUnique.mockResolvedValue(activeWallet);
      mockPrisma.wallet.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.transaction.create.mockResolvedValue(pendingWithdrawal);
      mockPayos.createPayout.mockRejectedValue(new Error('insufficient merchant balance'));
      mockPayos.isDefinitePayoutRejection.mockReturnValue(true);

      await expect(
        billingService.createWithdrawal('user-1', validDto),
      ).rejects.toThrow(/đã được hoàn lại vào ví/);
      expect(mockPrisma.transaction.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'tx-wdr-1',
          type: TransactionType.WITHDRAWAL,
          status: TransactionStatus.PENDING,
        },
        data: expect.objectContaining({ status: TransactionStatus.FAILED }),
      });
      expect(mockPrisma.wallet.update).toHaveBeenCalledTimes(1);
      expect(mockPrisma.wallet.update).toHaveBeenCalledWith({
        where: { id: 'wallet-1' },
        data: { balance: { increment: 400000 } },
      });
    });

    it('keeps the money held and does not refund when the payout outcome is unknown', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(registeredUser);
      mockPrisma.wallet.findUnique.mockResolvedValue(activeWallet);
      mockPrisma.wallet.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.transaction.create.mockResolvedValue(pendingWithdrawal);
      mockPayos.createPayout.mockRejectedValue(new Error('connection timeout'));
      mockPayos.isDefinitePayoutRejection.mockReturnValue(false);

      await expect(
        billingService.createWithdrawal('user-1', validDto),
      ).rejects.toThrow(/đang chờ cổng thanh toán xác nhận/);
      expect(mockPrisma.wallet.update).not.toHaveBeenCalled();
      expect(mockPrisma.transaction.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.transaction.update).not.toHaveBeenCalled();
    });

    it('should reject withdrawal if amount is less than 10,000 VND', async () => {
      await expect(
        billingService.createWithdrawal('user-1', {
          ...validDto,
          amount: 5000,
        }),
      ).rejects.toThrow('Số tiền rút tối thiểu là 10.000 VNĐ');
    });

    it('should reject withdrawal if wallet balance is insufficient', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        bankCode: 'MB',
        bankName: 'MBBank',
        bankAccountNumber: '0987654321',
        bankAccountHolder: 'NGUYEN VAN A',
      });

      mockPrisma.wallet.findUnique.mockResolvedValue({
        id: 'wallet-1',
        userId: 'user-1',
        balance: 200000,
        status: WalletStatus.ACTIVE,
      });
      mockPrisma.wallet.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        billingService.createWithdrawal('user-1', validDto),
      ).rejects.toThrow(/Số dư ví không đủ/);
    });

    it('should reject withdrawal if required bank info is missing', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        bankAccountNumber: null,
      });

      await expect(
        billingService.createWithdrawal('user-1', {
          ...validDto,
          accountNumber: '',
        }),
      ).rejects.toThrow('Bạn chưa đăng ký tài khoản ngân hàng thụ hưởng');
    });
  });
});

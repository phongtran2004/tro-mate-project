import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { BillingService } from '../../src/accounts/billing/billing.service';
import { EntitlementService } from '../../src/accounts/billing/entitlement.service';
import { ListingsService } from '../../src/listings/listings.service';
import {
  createLandlord,
  createListing,
  createTestPrisma,
  hasTestDatabase,
  resetTestDatabase,
  runConcurrently,
} from './test-database';

/**
 * Bất biến về tiền dưới tải đồng thời, kiểm trên PostgreSQL thật:
 *   - số dư ví không bao giờ âm;
 *   - tổng tiền đã chi/trừ không bao giờ vượt số dư ban đầu;
 *   - một lệnh nạp chỉ được cộng tiền đúng một lần;
 *   - một lượt đẩy tin miễn phí chỉ được dùng một lần.
 */
describe.skipIf(!hasTestDatabase)('wallet invariants under concurrent requests (real PostgreSQL)', () => {
  let prisma: PrismaClient;
  let payos: any;
  let billing: BillingService;
  let listings: ListingsService;

  const balanceOf = async (walletId: string) =>
    Number((await prisma.wallet.findUniqueOrThrow({ where: { id: walletId } })).balance);

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    payos = {
      isMockMode: vi.fn().mockReturnValue(true),
      // a webhook whose signature the gateway SDK has already verified
      verifyWebhook: vi.fn(async (body: any) => body.data),
      getPaymentInfo: vi.fn().mockResolvedValue(null),
      createPaymentLink: vi.fn(async (params: any) => ({
        ...params,
        accountNumber: '0988889999',
        accountName: 'CONG TY TRO MATE',
        bin: '970423',
        qrCode: 'https://img.vietqr.io/image/mock.png',
        checkoutUrl: 'http://localhost:3000/bang-gia',
        isMock: true,
      })),
      createPayout: vi.fn(async (params: any) => ({
        payoutId: `payout-${params.referenceId}`,
        referenceId: params.referenceId,
        amount: params.amount,
        status: 'SUCCEEDED',
      })),
      isDefinitePayoutRejection: vi.fn().mockReturnValue(true),
    };
    const entitlement = new EntitlementService(prisma as any);
    billing = new BillingService(prisma as any, payos, entitlement);
    listings = new ListingsService(prisma as any, {} as any, entitlement, undefined, undefined);
  });

  describe('withdrawal', () => {
    const withdraw = (userId: string, amount: number) =>
      billing.createWithdrawal(userId, {
        amount,
        bankCode: 'MB',
        bankName: 'MBBank',
        accountNumber: '0987654321',
        accountHolderName: 'NGUYEN VAN THU',
      } as any);

    it('pays out at most the balance when 10 withdrawals of 400,000 race on a 1,000,000 wallet', async () => {
      const landlord = await createLandlord(prisma, { balance: 1_000_000 });

      const { fulfilled, rejected } = await runConcurrently(10, () => withdraw(landlord.userId, 400_000));

      expect(fulfilled).toHaveLength(2);
      expect(rejected).toHaveLength(8);
      expect(payos.createPayout).toHaveBeenCalledTimes(2); // never more money sent than the wallet held
      expect(await balanceOf(landlord.walletId)).toBe(200_000);

      const completed = await prisma.transaction.findMany({
        where: { walletId: landlord.walletId, type: 'WITHDRAWAL', status: 'COMPLETED' },
      });
      expect(completed).toHaveLength(2);
    });

    it('refunds exactly what was held when the gateway rejects every payout', async () => {
      const landlord = await createLandlord(prisma, { balance: 1_000_000 });
      payos.createPayout.mockRejectedValue(new Error('merchant balance too low'));

      const { fulfilled } = await runConcurrently(5, () => withdraw(landlord.userId, 400_000));

      expect(fulfilled).toHaveLength(0);
      expect(await balanceOf(landlord.walletId)).toBe(1_000_000);
      const pending = await prisma.transaction.count({
        where: { walletId: landlord.walletId, status: 'PENDING' },
      });
      expect(pending).toBe(0);
    });

    it('keeps the money held (no refund) when the payout outcome is unknown', async () => {
      const landlord = await createLandlord(prisma, { balance: 500_000 });
      payos.createPayout.mockRejectedValue(new Error('socket hang up'));
      payos.isDefinitePayoutRejection.mockReturnValue(false);

      await expect(withdraw(landlord.userId, 400_000)).rejects.toThrow(/đang chờ cổng thanh toán xác nhận/);

      expect(await balanceOf(landlord.walletId)).toBe(100_000);
      const pending = await prisma.transaction.findMany({
        where: { walletId: landlord.walletId, type: 'WITHDRAWAL', status: 'PENDING' },
      });
      expect(pending).toHaveLength(1);
    });
  });

  describe('deposit', () => {
    it('credits a deposit exactly once when 10 webhooks for the same order arrive together', async () => {
      const landlord = await createLandlord(prisma, { balance: 0 });
      const deposit = await billing.createDeposit(landlord.userId, { amount: 200_000 } as any);

      await runConcurrently(10, () =>
        billing.handleWebhook({
          code: '00',
          success: true,
          data: { orderCode: Number(deposit.orderCode), amount: 200_000, code: '00', paymentLinkId: 'link-1' },
        }),
      );

      expect(await balanceOf(landlord.walletId)).toBe(200_000);
    });

    it('credits once when the webhook, status polling and the owner simulation race', async () => {
      const landlord = await createLandlord(prisma, { balance: 0 });
      const deposit = await billing.createDeposit(landlord.userId, { amount: 150_000 } as any);
      payos.getPaymentInfo.mockResolvedValue({ status: 'PAID', id: 'pay-1' });
      const orderCode = String(deposit.orderCode);

      await runConcurrently<unknown>(9, (i): Promise<unknown> => {
        if (i % 3 === 0) {
          return billing.handleWebhook({ code: '00', data: { orderCode: Number(orderCode), amount: 150_000 } });
        }
        if (i % 3 === 1) return billing.getTransactionStatus(landlord.userId, orderCode);
        return billing.simulatePaymentSuccess(landlord.userId, orderCode);
      });

      expect(await balanceOf(landlord.walletId)).toBe(150_000);
    });
  });

  describe('spotlight boost', () => {
    it('charges only as many boosts as the wallet can pay when 6 paid boosts race', async () => {
      const landlord = await createLandlord(prisma, { balance: 250_000 });
      const listing = await createListing(prisma, landlord);

      const { fulfilled, rejected } = await runConcurrently(6, () =>
        listings.boostListing(listing.id, landlord.userId),
      );

      expect(fulfilled).toHaveLength(2); // 2 x 100,000 fit in 250,000
      expect(rejected).toHaveLength(4);
      expect(await balanceOf(landlord.walletId)).toBe(50_000);
      const history = await prisma.listingBoostHistory.count({ where: { listingId: listing.id } });
      expect(history).toBe(2);
      const after = await prisma.listing.findUniqueOrThrow({ where: { id: listing.id } });
      expect(after.boostCount).toBe(2);
    });

    it('uses a single free boost only once when 5 requests race', async () => {
      const landlord = await createLandlord(prisma, { balance: 0 });
      const listing = await createListing(prisma, landlord);
      const membership = await prisma.membershipPackage.create({
        data: { name: 'Hội viên Bạc (kiểm thử)', description: 'gói thử', price: 99000, durationDays: 30 },
      });
      await prisma.subscription.create({
        data: {
          userId: landlord.userId,
          membershipPackageId: membership.id,
          startAt: new Date(Date.now() - 60_000),
          endAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          status: 'ACTIVE',
        },
      });

      const { fulfilled, rejected } = await runConcurrently(5, () =>
        listings.boostListing(listing.id, landlord.userId),
      );

      expect(fulfilled).toHaveLength(1);
      expect((fulfilled[0] as any).isFree).toBe(true);
      expect(rejected).toHaveLength(4); // no balance to pay for a second boost
      const freeUsed = await prisma.listingBoostHistory.count({
        where: { userId: landlord.userId, isFree: true },
      });
      expect(freeUsed).toBe(1);
      expect(await balanceOf(landlord.walletId)).toBe(0);
    });

    it('does not charge or boost when the wallet is locked', async () => {
      const landlord = await createLandlord(prisma, { balance: 500_000 });
      const listing = await createListing(prisma, landlord);
      await prisma.wallet.update({ where: { id: landlord.walletId }, data: { status: 'LOCKED' } });

      await expect(listings.boostListing(listing.id, landlord.userId)).rejects.toThrow(/ví đang bị khóa/);

      expect(await balanceOf(landlord.walletId)).toBe(500_000);
      const after = await prisma.listing.findUniqueOrThrow({ where: { id: listing.id } });
      expect(after.boostCount).toBe(0);
    });

    it('keeps the original publish date so the repost duration stays correct', async () => {
      const landlord = await createLandlord(prisma, { balance: 100_000 });
      const publishedAt = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
      const listing = await createListing(prisma, landlord, { publishedAt });

      await listings.boostListing(listing.id, landlord.userId);

      const after = await prisma.listing.findUniqueOrThrow({ where: { id: listing.id } });
      expect(after.publishedAt?.getTime()).toBe(publishedAt.getTime());
      expect(after.lastRepostedAt).not.toBeNull();
      expect(after.spotlightExpiresAt!.getTime()).toBeGreaterThan(Date.now());
    });
  });
});

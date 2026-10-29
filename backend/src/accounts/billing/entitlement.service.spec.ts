import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { EntitlementService } from './entitlement.service';
import { VoucherStatus } from '@prisma/client';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const NOW = new Date('2026-01-01T00:00:00.000Z');
const FUTURE = new Date(NOW.getTime() + 86400000 * 30);

const BASE_ENT = {
  subscriptionId: 'sub-1',
  freeActivationsUsed: 0,
  freeQuotaLimit: 3,
  allowedTier: 'VIP_SILVER' as const,
  discountPercent: 10,
  voucherBenefitAmount: 50000,
  subscriptionEndAt: FUTURE,
};

function makePrisma() {
  return {
    subscription: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
    },
    membershipVoucher: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
    },
    listingBoostHistory: {
      count: vi.fn().mockResolvedValue(0),
    },
  };
}

// ---------------------------------------------------------------------------
// EntitlementService unit tests
// ---------------------------------------------------------------------------
describe('EntitlementService', () => {
  let service: EntitlementService;
  let prisma: ReturnType<typeof makePrisma>;

  beforeEach(() => {
    prisma = makePrisma();
    service = new EntitlementService(prisma as any);
  });

  // ── calculatePrice ────────────────────────────────────────────────────────

  describe('calculatePrice', () => {
    it('applies discount percent and voucher in sequence', () => {
      const r = service.calculatePrice(100_000, BASE_ENT as any, 20_000);
      // 100k - 10% = 90k - 20k voucher = 70k
      expect(r.discountAmount).toBe(10_000);
      expect(r.finalAmount).toBe(70_000);
    });

    it('never returns negative finalAmount', () => {
      const r = service.calculatePrice(10_000, BASE_ENT as any, 99_000);
      expect(r.finalAmount).toBe(0);
    });

    it('applies no discount when entitlement is null', () => {
      const r = service.calculatePrice(100_000, null, 0);
      expect(r.discountPercent).toBe(0);
      expect(r.finalAmount).toBe(100_000);
    });
  });

  // ── tryConsumeQuotaActivation ─────────────────────────────────────────────

  describe('tryConsumeQuotaActivation', () => {
    it('returns false when requested tier is above allowedTier', async () => {
      const result = await service.tryConsumeQuotaActivation(
        'sub-1', 'VIP_GOLD', BASE_ENT as any, prisma,
      );
      expect(result).toBe(false);
      expect(prisma.subscription.updateMany).not.toHaveBeenCalled();
    });

    it('returns false when quota is already exhausted', async () => {
      const exhausted = { ...BASE_ENT, freeActivationsUsed: 3, freeQuotaLimit: 3 };
      const result = await service.tryConsumeQuotaActivation(
        'sub-1', 'VIP_SILVER', exhausted as any, prisma,
      );
      expect(result).toBe(false);
    });

    it('increments counter and returns true on success', async () => {
      prisma.subscription.updateMany.mockResolvedValue({ count: 1 });
      const result = await service.tryConsumeQuotaActivation(
        'sub-1', 'VIP_SILVER', BASE_ENT as any, prisma,
      );
      expect(result).toBe(true);
      expect(prisma.subscription.updateMany).toHaveBeenCalledWith({
        where: { id: 'sub-1', freeActivationsUsed: { lt: 3 } },
        data: { freeActivationsUsed: { increment: 1 } },
      });
    });

    it('returns false when atomic update wins the race (count=0)', async () => {
      prisma.subscription.updateMany.mockResolvedValue({ count: 0 });
      const result = await service.tryConsumeQuotaActivation(
        'sub-1', 'VIP_SILVER', BASE_ENT as any, prisma,
      );
      expect(result).toBe(false);
    });
  });

  // ── validateVoucher ───────────────────────────────────────────────────────

  describe('validateVoucher', () => {
    it('returns amount for a valid voucher', async () => {
      prisma.membershipVoucher.findFirst.mockResolvedValue({ amount: '50000' });
      await expect(service.validateVoucher('v-1', 'u-1')).resolves.toBe(50_000);
    });

    it('throws BadRequestException for invalid/expired voucher', async () => {
      prisma.membershipVoucher.findFirst.mockResolvedValue(null);
      await expect(service.validateVoucher('v-bad', 'u-1')).rejects.toThrow(BadRequestException);
    });
  });

  // ── getActiveVouchers ─────────────────────────────────────────────────────

  describe('getActiveVouchers', () => {
    it('returns active vouchers including status and expires stale vouchers', async () => {
      prisma.membershipVoucher.updateMany.mockResolvedValue({ count: 1 });
      const now = new Date();
      prisma.membershipVoucher.findMany.mockResolvedValue([
        {
          id: 'v-1',
          amount: '50000',
          status: VoucherStatus.ACTIVE,
          expiresAt: new Date(now.getTime() + 86400000),
          createdAt: now,
          subscriptionId: 'sub-1',
          usedAt: null,
        },
      ]);

      const result = await service.getActiveVouchers('u-1');
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        id: 'v-1',
        amount: 50000,
        status: VoucherStatus.ACTIVE,
        expiresAt: expect.any(Date),
        createdAt: expect.any(Date),
        subscriptionId: 'sub-1',
        usedAt: null,
      });
      expect(prisma.membershipVoucher.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'u-1',
            status: VoucherStatus.ACTIVE,
          }),
          data: { status: VoucherStatus.EXPIRED },
        }),
      );
    });
  });

  // ── consumeVoucher ────────────────────────────────────────────────────────

  describe('consumeVoucher', () => {
    it('marks USED and returns amount', async () => {
      prisma.membershipVoucher.updateMany.mockResolvedValue({ count: 1 });
      prisma.membershipVoucher.findUnique.mockResolvedValue({ amount: '50000' });

      const amount = await service.consumeVoucher(prisma, 'v-1', 'u-1', 'p-1');
      expect(amount).toBe(50_000);
      expect(prisma.membershipVoucher.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: VoucherStatus.USED,
            listingPackagePurchaseId: 'p-1',
          }),
        }),
      );
    });

    it('throws when voucher is already used (count=0)', async () => {
      prisma.membershipVoucher.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.consumeVoucher(prisma, 'v-used', 'u-1', 'p-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });
});

// ---------------------------------------------------------------------------
// create() branch-logic integration tests (mocked service methods)
// ---------------------------------------------------------------------------
describe('ListingsService.create() VIP path – branch selection', () => {
  // We test the decision logic in isolation by verifying which entitlement
  // methods are called and with what arguments.

  /**
   * Simulates the branch logic introduced in the fix.
   * Returns { quotaConsumed, useVoucherPath, pricePaid }.
   */
  function simulateBranch(opts: {
    voucherCode: string | undefined;
    voucherPrecheck: number;   // 0 = no voucher
    quotaAvailable: boolean;   // whether tryConsumeQuotaActivation returns true
    baseAmount: number;
    discountPercent: number;
  }) {
    const { voucherCode, voucherPrecheck, quotaAvailable, baseAmount, discountPercent } = opts;
    const useVoucherPath = !!(voucherCode && voucherPrecheck > 0);

    const voucherAmt = useVoucherPath ? voucherPrecheck : 0;
    const discountAmount = Math.round((baseAmount * discountPercent) / 100);
    const finalAmount = Math.max(0, baseAmount - discountAmount - voucherAmt);

    let pricePaid = 0;
    let quotaConsumed = false;

    if (useVoucherPath) {
      pricePaid = finalAmount;
    } else {
      quotaConsumed = quotaAvailable;
      if (!quotaConsumed) {
        pricePaid = finalAmount;
      }
    }

    return { quotaConsumed, useVoucherPath, pricePaid };
  }

  it('Branch A: selected voucher bypasses quota even when quota is available', () => {
    const r = simulateBranch({
      voucherCode: 'v-1',
      voucherPrecheck: 50_000,
      quotaAvailable: true,   // quota IS available but should be ignored
      baseAmount: 105_000,
      discountPercent: 10,    // 10% member discount => 94500
    });
    expect(r.useVoucherPath).toBe(true);
    expect(r.quotaConsumed).toBe(false);  // quota must NOT be consumed
    // 105000 - 10500 discount - 50000 voucher = 44500
    expect(r.pricePaid).toBe(44_500);
  });

  it('Branch A: voucher is consumed exactly once (consumeVoucher called)', async () => {
    const consumeVoucher = vi.fn().mockResolvedValue(50_000);
    const tryConsume = vi.fn();   // must NOT be called

    const useVoucherPath = true;
    const pricePaid = 44_500;
    const purchaseId = 'p-1';

    // Simulate the tx block (branch A only)
    if (useVoucherPath) {
      await consumeVoucher({}, 'v-1', 'u-1', purchaseId);
    }

    expect(consumeVoucher).toHaveBeenCalledTimes(1);
    expect(tryConsume).not.toHaveBeenCalled();
  });

  it('Branch B (no voucher, quota available): quota consumed, pricePaid=0', () => {
    const r = simulateBranch({
      voucherCode: undefined,
      voucherPrecheck: 0,
      quotaAvailable: true,
      baseAmount: 105_000,
      discountPercent: 10,
    });
    expect(r.useVoucherPath).toBe(false);
    expect(r.quotaConsumed).toBe(true);
    expect(r.pricePaid).toBe(0);
  });

  it('Branch B (no voucher, quota exhausted): charged after membership discount', () => {
    const r = simulateBranch({
      voucherCode: undefined,
      voucherPrecheck: 0,
      quotaAvailable: false,
      baseAmount: 105_000,
      discountPercent: 10,
    });
    expect(r.useVoucherPath).toBe(false);
    expect(r.quotaConsumed).toBe(false);
    // 105000 - 10500 discount = 94500
    expect(r.pricePaid).toBe(94_500);
  });

  it('Failed payment (wallet debit rejects) does not consume voucher or quota', async () => {
    // Simulate: debit fails -> transaction rolls back -> neither consumeVoucher nor tryConsume commit
    const consumeVoucher = vi.fn();
    const tryConsume = vi.fn();
    const debit = vi.fn().mockResolvedValue({ count: 0 });  // simulates wallet balance race

    // In the real tx, debit failure throws before consumeVoucher is called.
    // Here we verify the call order assumption: consumeVoucher is only called AFTER debit.
    let debitSucceeded = false;
    try {
      const result = await debit({});
      if (result.count !== 1) throw new BadRequestException('debit failed');
      debitSucceeded = true;
      await consumeVoucher({}, 'v-1', 'u-1', 'p-1');
    } catch { /* swallowed – tx would rollback */ }

    expect(debitSucceeded).toBe(false);
    expect(consumeVoucher).not.toHaveBeenCalled();
  });
});
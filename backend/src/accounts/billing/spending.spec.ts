import { NotFoundException } from '@nestjs/common';
import { Prisma, TransactionType } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { BillingService } from './billing.service';
import { summarizeSpending, vnMonthStart } from './spending';

describe('landlord spending', () => {
  it('starts "this month" at midnight on the 1st, Vietnam time', () => {
    // 22/12/2026 10:00 giờ VN -> 01/12/2026 00:00 giờ VN = 30/11/2026 17:00 UTC
    expect(vnMonthStart(new Date('2026-12-22T03:00:00.000Z')).toISOString()).toBe('2026-11-30T17:00:00.000Z');
    // 01/01/2027 03:00 giờ VN vẫn là tháng 1 dù theo UTC còn là ngày 31/12
    expect(vnMonthStart(new Date('2026-12-31T20:00:00.000Z')).toISOString()).toBe('2026-12-31T17:00:00.000Z');
  });

  it('adds listing packages and boosts as advertising, membership separately', () => {
    expect(
      summarizeSpending([
        { type: TransactionType.LISTING_PACKAGE_PAYMENT, _sum: { amount: new Prisma.Decimal('45000.00') } },
        { type: TransactionType.MEMBERSHIP_PAYMENT, _sum: { amount: 99000 } },
      ]),
    ).toEqual({ advertising: 45000, membership: 99000, total: 144000 });
    expect(summarizeSpending([])).toEqual({ advertising: 0, membership: 0, total: 0 });
  });

  it('counts only completed payments of the user wallet, this month and all time', async () => {
    const prisma: any = {
      wallet: { findUnique: vi.fn().mockResolvedValue({ id: 'w1' }) },
      transaction: {
        groupBy: vi
          .fn()
          .mockResolvedValueOnce([{ type: TransactionType.LISTING_PACKAGE_PAYMENT, _sum: { amount: 120000 } }])
          .mockResolvedValueOnce([{ type: TransactionType.LISTING_PACKAGE_PAYMENT, _sum: { amount: 20000 } }]),
      },
    };
    const service = new BillingService(prisma, {} as any, {} as any);

    const result = await service.spending('u1', new Date('2026-12-22T03:00:00.000Z'));

    const allTimeWhere = prisma.transaction.groupBy.mock.calls[0][0].where;
    expect(allTimeWhere).toEqual({
      walletId: 'w1',
      status: 'COMPLETED',
      type: { in: [TransactionType.LISTING_PACKAGE_PAYMENT, TransactionType.MEMBERSHIP_PAYMENT] },
    });
    expect(prisma.transaction.groupBy.mock.calls[1][0].where.createdAt).toEqual({ gte: new Date('2026-11-30T17:00:00.000Z') });
    expect(result.allTime.total).toBe(120000);
    expect(result.thisMonth.advertising).toBe(20000);
  });

  it('reports a missing wallet', async () => {
    const prisma: any = { wallet: { findUnique: vi.fn().mockResolvedValue(null) } };
    await expect(new BillingService(prisma, {} as any, {} as any).spending('u1')).rejects.toThrow(NotFoundException);
  });
});

import { ListingPackageTier, ListingStatus } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ListingsService } from './listings.service';

const CLEAN = {
  trustScore: 92,
  riskLevel: 'LOW' as const,
  flags: [],
  summary: 'ok',
  autoReject: false,
  rejectionReason: null,
  needsManualReview: false,
  unverifiedStages: [],
};
const DEGRADED = {
  ...CLEAN,
  trustScore: 95,
  needsManualReview: true,
  unverifiedStages: ['TEXT' as const],
  summary: 'AI chưa kiểm duyệt được nội dung; tin được chuyển cho quản trị viên duyệt thủ công.',
};
const VIOLATING = {
  ...CLEAN,
  trustScore: 5,
  riskLevel: 'CRITICAL' as const,
  flags: ['FRAUD_SCAM'],
  autoReject: true,
  rejectionReason: 'Nội dung có dấu hiệu lừa đảo đặt cọc',
};

const baseDto = {
  roomId: 'room-1',
  title: 'Phòng trọ khép kín gần IUH',
  description: 'Phòng sạch sẽ, có máy lạnh, giờ giấc tự do, gần trường.',
  rentalPrice: 3200000,
  deposit: 3200000,
  availableFrom: '2026-12-01',
} as any;

describe('ListingsService.create - moderation outcome decides publication and charging', () => {
  let prisma: any;
  let moderation: { moderateListing: ReturnType<typeof vi.fn> };
  let entitlement: any;
  let gateway: { notifyListingUpdated: ReturnType<typeof vi.fn> };
  let service: ListingsService;

  const createdData = () => prisma.listing.create.mock.calls[0][0].data;
  const auditAction = () => prisma.listingModerationHistory.create.mock.calls[0][0].data.action;
  const notification = () => prisma.notification.create.mock.calls[0][0].data;

  beforeEach(() => {
    prisma = {
      room: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'room-1',
          area: 25,
          property: { ownerId: 'owner-1', address: '55/3 Quang Trung', ward: 'P10', district: 'Gò Vấp', province: 'TP. Hồ Chí Minh' },
        }),
      },
      listing: {
        create: vi.fn(async ({ data }: any) => ({ id: 'listing-1', ...data })),
        findUniqueOrThrow: vi.fn(async () => ({ id: 'listing-1', posterId: 'owner-1', title: baseDto.title, status: ListingStatus.PUBLISHED })),
      },
      listingPackage: { findFirst: vi.fn().mockResolvedValue({ id: 'pkg-gold', dailyPrice: 15000 }) },
      listingPackagePurchase: { create: vi.fn().mockResolvedValue({ id: 'purchase-1' }) },
      listingModerationHistory: { create: vi.fn() },
      notification: { create: vi.fn() },
      property: { update: vi.fn() },
      wallet: {
        findUnique: vi.fn().mockResolvedValue({ id: 'wallet-1', status: 'ACTIVE', balance: 1000000 }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      transaction: { create: vi.fn() },
      $executeRawUnsafe: vi.fn(),
      $transaction: vi.fn(async (cb: any) => cb(prisma)),
    };
    moderation = { moderateListing: vi.fn().mockResolvedValue(CLEAN) };
    entitlement = {
      getActiveEntitlement: vi.fn().mockResolvedValue(null),
      validateVoucher: vi.fn(),
      calculatePrice: vi.fn((base: number) => ({ finalAmount: base, discountPercent: 0, discountAmount: 0 })),
      tryConsumeQuotaActivation: vi.fn().mockResolvedValue(false),
      consumeVoucher: vi.fn(),
    };
    gateway = { notifyListingUpdated: vi.fn() };
    service = new ListingsService(prisma, {} as any, entitlement, gateway as any, moderation as any);
  });

  it('publishes immediately when the AI fully checked the listing and found nothing', async () => {
    const result: any = await service.create('owner-1', baseDto);

    expect(createdData().status).toBe(ListingStatus.PUBLISHED);
    expect(createdData().publishedAt).toBeInstanceOf(Date);
    expect(auditAction()).toBe('AUTO_PUBLISH_AI');
    expect(result._moderation).toEqual({ outcome: 'PUBLISHED', vipDeferred: false });
    expect(gateway.notifyListingUpdated).not.toHaveBeenCalled();
  });

  it('refuses a new listing for a room recorded as rented, before calling the AI', async () => {
    prisma.room.findUnique.mockResolvedValue({
      id: 'room-1',
      area: 25,
      status: 'OCCUPIED',
      property: { ownerId: 'owner-1', address: '55/3 Quang Trung', ward: 'P10', district: 'Gò Vấp', province: 'TP. Hồ Chí Minh' },
    });

    await expect(service.create('owner-1', baseDto)).rejects.toThrow(/đang có người thuê/);
    expect(moderation.moderateListing).not.toHaveBeenCalled();
    expect(prisma.listing.create).not.toHaveBeenCalled();
  });

  it('queues the listing for an administrator when the AI could not finish its checks', async () => {
    moderation.moderateListing.mockResolvedValue(DEGRADED);

    const result: any = await service.create('owner-1', baseDto);

    expect(createdData().status).toBe(ListingStatus.PENDING);
    expect(createdData().publishedAt).toBeNull();
    expect(createdData().rejectionReason).toBeNull();
    expect(auditAction()).toBe('AUTO_PENDING_REVIEW');
    expect(notification().title).toContain('chờ quản trị viên duyệt');
    expect(result._moderation.outcome).toBe('PENDING');
    // the admin queue is told in real time
    expect(gateway.notifyListingUpdated).toHaveBeenCalledWith(
      'owner-1',
      expect.objectContaining({ listingId: 'listing-1', status: ListingStatus.PENDING }),
    );
  });

  it('queues the listing instead of publishing when the moderation service throws', async () => {
    moderation.moderateListing.mockRejectedValue(new Error('AI crashed'));

    await service.create('owner-1', baseDto);

    expect(createdData().status).toBe(ListingStatus.PENDING);
    expect(createdData().publishedAt).toBeNull();
  });

  it('queues the listing when no moderation service is available at all', async () => {
    service = new ListingsService(prisma, {} as any, entitlement, gateway as any, undefined);

    await service.create('owner-1', baseDto);

    expect(createdData().status).toBe(ListingStatus.PENDING);
  });

  it('rejects a violating listing', async () => {
    moderation.moderateListing.mockResolvedValue(VIOLATING);

    await service.create('owner-1', baseDto);

    expect(createdData().status).toBe(ListingStatus.REJECTED);
    expect(createdData().rejectionReason).toBe(VIOLATING.rejectionReason);
    expect(auditAction()).toBe('AUTO_REJECT_AI');
  });

  describe('VIP package', () => {
    const vipDto = { ...baseDto, vipTier: ListingPackageTier.VIP_GOLD, durationDays: 7 };

    it('charges the wallet when the listing is published', async () => {
      await service.create('owner-1', vipDto);

      expect(prisma.wallet.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { balance: { decrement: 105000 } } }),
      );
      expect(createdData().vipTier).toBe(ListingPackageTier.VIP_GOLD);
    });

    it('does not charge or consume quota when the listing is rejected', async () => {
      moderation.moderateListing.mockResolvedValue(VIOLATING);

      const result: any = await service.create('owner-1', vipDto);

      expect(prisma.wallet.updateMany).not.toHaveBeenCalled();
      expect(entitlement.tryConsumeQuotaActivation).not.toHaveBeenCalled();
      expect(prisma.listingPackagePurchase.create).not.toHaveBeenCalled();
      expect(createdData().vipTier).toBe(ListingPackageTier.NORMAL);
      expect(result._moderation).toEqual({ outcome: 'REJECTED', vipDeferred: true });
    });

    it('does not charge while the listing waits for manual review, and says so', async () => {
      moderation.moderateListing.mockResolvedValue(DEGRADED);

      const result: any = await service.create('owner-1', vipDto);

      expect(prisma.wallet.updateMany).not.toHaveBeenCalled();
      expect(prisma.transaction.create).not.toHaveBeenCalled();
      expect(createdData().status).toBe(ListingStatus.PENDING);
      expect(createdData().vipTier).toBe(ListingPackageTier.NORMAL);
      expect(notification().content).toContain('chưa bị trừ tiền');
      expect(result._moderation.vipDeferred).toBe(true);
    });
  });
});

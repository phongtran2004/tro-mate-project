import { ForbiddenException } from '@nestjs/common';
import { ListingStatus, UserRole, VerificationStatus } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  assertOwnerStatusChange,
  isModerationViolating,
} from './listing-moderation.policy';
import { ListingsService } from './listings.service';

const CLEAN = {
  trustScore: 92,
  riskLevel: 'LOW' as const,
  flags: [],
  summary: 'ok',
  autoReject: false,
  rejectionReason: null,
};
const VIOLATING = {
  trustScore: 20,
  riskLevel: 'CRITICAL' as const,
  flags: ['FRAUD_SCAM'],
  summary: 'scam',
  autoReject: true,
  rejectionReason: 'Nội dung có dấu hiệu lừa đảo đặt cọc',
};

describe('listing moderation policy', () => {
  it('treats low score, high risk, auto-reject or a severe flag as a violation', () => {
    expect(isModerationViolating(CLEAN)).toBe(false);
    expect(isModerationViolating({ ...CLEAN, trustScore: 59 })).toBe(true);
    expect(isModerationViolating({ ...CLEAN, riskLevel: 'HIGH' })).toBe(true);
    expect(isModerationViolating({ ...CLEAN, autoReject: true })).toBe(true);
    expect(isModerationViolating({ ...CLEAN, flags: ['GAMBLING'] })).toBe(true);
    expect(isModerationViolating({ ...CLEAN, flags: ['MINOR_NOTE'] })).toBe(false);
  });

  describe('assertOwnerStatusChange', () => {
    const own = (currentStatus: ListingStatus, hiddenByModeration = false) => ({
      currentStatus,
      hiddenByModeration,
    });

    it('lets the owner hide a published listing and repost a self-hidden or expired one', () => {
      expect(() => assertOwnerStatusChange('HIDDEN', own('PUBLISHED'))).not.toThrow();
      expect(() => assertOwnerStatusChange('PUBLISHED', own('HIDDEN'))).not.toThrow();
      expect(() => assertOwnerStatusChange('PUBLISHED', own('EXPIRED'))).not.toThrow();
    });

    it('blocks self-publishing a rejected listing', () => {
      expect(() => assertOwnerStatusChange('PUBLISHED', own('REJECTED'))).toThrow(
        ForbiddenException,
      );
    });

    it('blocks restoring a listing hidden by an administrator or an upheld report', () => {
      expect(() => assertOwnerStatusChange('PUBLISHED', own('HIDDEN', true))).toThrow(
        /bị tạm ẩn do vi phạm/,
      );
    });

    it('blocks the REJECTED -> HIDDEN -> PUBLISHED detour and admin-only statuses', () => {
      expect(() => assertOwnerStatusChange('HIDDEN', own('REJECTED'))).toThrow(ForbiddenException);
      expect(() => assertOwnerStatusChange('PENDING', own('REJECTED'))).toThrow(ForbiddenException);
      expect(() => assertOwnerStatusChange('DRAFT', own('PUBLISHED'))).toThrow(ForbiddenException);
      expect(() => assertOwnerStatusChange('REJECTED', own('PUBLISHED'))).toThrow(ForbiddenException);
    });
  });
});

describe('ListingsService.update - authorisation and re-moderation', () => {
  let prisma: any;
  let moderation: { moderateListing: ReturnType<typeof vi.fn> };
  let service: ListingsService;
  let stored: any;

  const updateData = () => prisma.listing.update.mock.calls[0][0].data;

  beforeEach(() => {
    stored = {
      id: 'listing-1',
      status: ListingStatus.PUBLISHED,
      posterId: 'owner-1',
      title: 'Phòng trọ khép kín gần IUH',
      description: 'Phòng sạch sẽ, có máy lạnh, giờ giấc tự do.',
      rentalPrice: 3200000,
      deposit: 3200000,
      videoUrl: null,
      rejectionReason: null,
      images: [{ imageUrl: 'https://cdn.test/a.jpg' }],
    };
    prisma = {
      listing: {
        findUnique: vi.fn(async () => stored),
        update: vi.fn(async ({ data }: any) => ({ ...stored, ...data })),
      },
      listingImage: { deleteMany: vi.fn(), createMany: vi.fn() },
      property: { update: vi.fn() },
      listingModerationHistory: {
        create: vi.fn(),
        findFirst: vi.fn().mockResolvedValue(null),
      },
      $transaction: vi.fn(async (cb: any) => cb(prisma)),
    };
    moderation = { moderateListing: vi.fn().mockResolvedValue(CLEAN) };
    service = new ListingsService(
      prisma,
      {} as any,
      {} as any,
      undefined,
      moderation as any,
    );
  });

  it('ignores verification fields sent by a landlord: the verified badge cannot be self-granted', async () => {
    await service.update('listing-1', 'owner-1', UserRole.USER, {
      isVerified: true,
      verificationStatus: VerificationStatus.VERIFIED,
      verificationRejectionReason: 'x',
      rejectionReason: 'x',
    } as any);

    const data = updateData();
    expect(data).not.toHaveProperty('isVerified');
    expect(data).not.toHaveProperty('verificationStatus');
    expect(data).not.toHaveProperty('verifiedAt');
    expect(data).not.toHaveProperty('verificationRejectionReason');
    expect(data).not.toHaveProperty('rejectionReason');
  });

  it('still lets an administrator grant the verified badge', async () => {
    await service.update('listing-1', 'admin-1', UserRole.ADMIN, { isVerified: true } as any);

    const data = updateData();
    expect(data.isVerified).toBe(true);
    expect(data.verificationStatus).toBe(VerificationStatus.VERIFIED);
    expect(data.verifiedAt).toBeInstanceOf(Date);
  });

  it('refuses a landlord publishing their own rejected listing by status alone', async () => {
    stored.status = ListingStatus.REJECTED;

    await expect(
      service.update('listing-1', 'owner-1', UserRole.USER, {
        status: ListingStatus.PUBLISHED,
      } as any),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.listing.update).not.toHaveBeenCalled();
  });

  it('refuses a landlord restoring a listing hidden after an upheld report', async () => {
    stored.status = ListingStatus.HIDDEN;
    stored.rejectionReason = 'Bị tạm ẩn do khiếu nại vi phạm';

    await expect(
      service.update('listing-1', 'owner-1', UserRole.USER, {
        status: ListingStatus.PUBLISHED,
      } as any),
    ).rejects.toThrow(/bị tạm ẩn do vi phạm/);
    expect(prisma.listing.update).not.toHaveBeenCalled();
  });

  it('refuses a landlord restoring a listing whose last hide was done by an administrator', async () => {
    stored.status = ListingStatus.HIDDEN;
    prisma.listingModerationHistory.findFirst.mockResolvedValue({ moderatorId: 'admin-1' });

    await expect(
      service.update('listing-1', 'owner-1', UserRole.USER, {
        status: ListingStatus.PUBLISHED,
      } as any),
    ).rejects.toThrow(ForbiddenException);
  });

  it('lets a landlord repost a listing they hid themselves, without an AI call', async () => {
    stored.status = ListingStatus.HIDDEN;

    await service.update('listing-1', 'owner-1', UserRole.USER, {
      status: ListingStatus.PUBLISHED,
    } as any);

    expect(updateData().status).toBe(ListingStatus.PUBLISHED);
    expect(moderation.moderateListing).not.toHaveBeenCalled();
  });

  it('refuses a landlord reposting a listing while its room is recorded as rented', async () => {
    stored.status = ListingStatus.HIDDEN;
    stored.room = { area: 20, status: 'OCCUPIED', property: { province: 'TP. Hồ Chí Minh' } };

    await expect(
      service.update('listing-1', 'owner-1', UserRole.USER, { status: ListingStatus.PUBLISHED } as any),
    ).rejects.toThrow(/đang có người thuê/);
    expect(prisma.listing.update).not.toHaveBeenCalled();
  });

  it('still lets a landlord edit the content of a published listing whose room is rented', async () => {
    stored.room = { area: 20, status: 'OCCUPIED', property: { province: 'TP. Hồ Chí Minh' } };

    await service.update('listing-1', 'owner-1', UserRole.USER, { internetPrice: 100000 } as any);

    expect(prisma.listing.update).toHaveBeenCalled();
  });

  it('re-moderates a published listing when its content is edited, and rejects it if it now violates', async () => {
    moderation.moderateListing.mockResolvedValue(VIOLATING);

    await service.update('listing-1', 'owner-1', UserRole.USER, {
      title: 'Chuyển khoản cọc trước giữ phòng, không cần xem',
    } as any);

    const data = updateData();
    expect(data.status).toBe(ListingStatus.REJECTED);
    expect(data.rejectionReason).toBe(VIOLATING.rejectionReason);
    expect(data.publishedAt).toBeNull();
  });

  it('moderates the full resulting content, not only the patched field', async () => {
    stored.status = ListingStatus.REJECTED;

    await service.update('listing-1', 'owner-1', UserRole.USER, {
      title: 'Tiêu đề mới sạch sẽ',
    } as any);

    expect(moderation.moderateListing).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Tiêu đề mới sạch sẽ',
        description: stored.description, // the stored text is still checked
        rentalPrice: 3200000,
        deposit: 3200000,
        images: stored.images,
      }),
    );
    expect(updateData().status).toBe(ListingStatus.PUBLISHED);
  });

  it('keeps a rejected listing rejected when the edited content still violates', async () => {
    stored.status = ListingStatus.REJECTED;
    moderation.moderateListing.mockResolvedValue(VIOLATING);

    await service.update('listing-1', 'owner-1', UserRole.USER, { title: 'x' } as any);

    expect(updateData().status).toBe(ListingStatus.REJECTED);
  });

  it('fails closed: a rejected listing is not republished when moderation is unavailable, it waits for an administrator', async () => {
    stored.status = ListingStatus.REJECTED;
    moderation.moderateListing.mockRejectedValue(new Error('AI timeout'));

    await service.update('listing-1', 'owner-1', UserRole.USER, { title: 'x' } as any);

    const data = updateData();
    expect(data.status).toBe(ListingStatus.PENDING);
    expect(data.publishedAt).toBeNull();
    expect(data.title).toBe('x'); // the landlord's edit is kept
  });

  it('takes an edited published listing off the site until an administrator reviews it when the AI could not check the new content', async () => {
    moderation.moderateListing.mockResolvedValue({
      ...CLEAN,
      needsManualReview: true,
      unverifiedStages: ['IMAGES'],
    });

    await service.update('listing-1', 'owner-1', UserRole.USER, {
      images: [{ imageUrl: 'https://cdn.test/new.jpg', isCover: true }],
    } as any);

    expect(updateData().status).toBe(ListingStatus.PENDING);
    expect(updateData().publishedAt).toBeNull();
  });

  it('lets an administrator approve a pending listing', async () => {
    stored.status = ListingStatus.PENDING;

    await service.update('listing-1', 'admin-1', UserRole.ADMIN, {
      status: ListingStatus.PUBLISHED,
    } as any);

    expect(updateData().status).toBe(ListingStatus.PUBLISHED);
    expect(updateData().publishedAt).toBeInstanceOf(Date);
    expect(moderation.moderateListing).not.toHaveBeenCalled();
  });

  it('does not let the landlord publish their own pending listing', async () => {
    stored.status = ListingStatus.PENDING;

    await expect(
      service.update('listing-1', 'owner-1', UserRole.USER, {
        status: ListingStatus.PUBLISHED,
      } as any),
    ).rejects.toThrow(ForbiddenException);
  });

  it('does not call the AI for edits that do not touch moderated content', async () => {
    await service.update('listing-1', 'owner-1', UserRole.USER, {
      electricityRate: 3500,
    } as any);

    expect(moderation.moderateListing).not.toHaveBeenCalled();
    expect(updateData()).not.toHaveProperty('status');
  });
});

describe('ListingsService.updateAutoRepost', () => {
  it('only flips the switch: turning it on or off does not move the listing in the ranking', async () => {
    const prisma: any = {
      listing: {
        findUnique: vi.fn().mockResolvedValue({ id: 'l1', posterId: 'owner-1', status: ListingStatus.PUBLISHED, title: 'Phòng', expiredAt: null }),
        update: vi.fn(async ({ data }: any) => ({ id: 'l1', lastRepostedAt: null, ...data })),
      },
    };
    const service = new ListingsService(prisma, {} as any, {} as any, undefined, undefined);

    await service.updateAutoRepost('l1', 'owner-1', true);
    await service.updateAutoRepost('l1', 'owner-1', false);

    expect(prisma.listing.update.mock.calls[0][0].data).toEqual({ autoRepostEnabled: true });
    expect(prisma.listing.update.mock.calls[1][0].data).toEqual({ autoRepostEnabled: false });
  });
});

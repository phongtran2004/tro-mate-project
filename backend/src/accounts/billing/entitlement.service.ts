import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ListingPackageTier, VoucherStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

const TIER_PRIORITY: Record<ListingPackageTier, number> = {
  NORMAL: 0,
  VIP_SILVER: 1,
  VIP_GOLD: 2,
  VIP_DIAMOND: 3,
};

export interface ActiveEntitlement {
  subscriptionId: string;
  packageName?: string;
  freeActivationsUsed: number;
  freeQuotaLimit: number;
  freeActivationsRemaining: number;
  allowedTier: ListingPackageTier | null;
  discountPercent: number;
  voucherBenefitAmount: number;
  subscriptionEndAt: Date;
  spotlightBoostsLimit: number;
  spotlightBoostsUsed: number;
  spotlightBoostsRemaining: number;
}

export interface PriceCalculation {
  baseAmount: number;
  discountPercent: number;
  discountAmount: number;
  voucherAmount: number;
  finalAmount: number;
}

@Injectable()
export class EntitlementService {
  private readonly logger = new Logger(EntitlementService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Returns the current highest-priority active subscription and its benefits, or null. */
  async getActiveEntitlement(userId: string): Promise<ActiveEntitlement | null> {
    const now = new Date();
    const sub = await this.prisma.subscription.findFirst({
      where: { userId, status: 'ACTIVE', endAt: { gt: now } },
      include: { membershipPackage: { include: { benefits: true } } },
      orderBy: [{ membershipPackage: { priorityLevel: 'desc' } }, { endAt: 'desc' }],
    });
    if (!sub) return null;

    const benefits = sub.membershipPackage.benefits;
    const freeListing = benefits.find((b) => b.type === 'FREE_LISTING');
    const discount = benefits.find((b) => b.type === 'LISTING_DISCOUNT');
    const voucher = benefits.find((b) => b.type === 'VOUCHER');

    const freeQuotaLimit = freeListing ? Number(freeListing.value) : 0;
    const freeActivationsUsed = sub.freeActivationsUsed || 0;
    const freeActivationsRemaining = Math.max(0, freeQuotaLimit - freeActivationsUsed);

    let spotlightBoostsLimit = 0;
    if (sub.membershipPackage) {
      const pkgName = sub.membershipPackage.name.toLowerCase();
      if (pkgName.includes('kim cương') || pkgName.includes('diamond')) {
        spotlightBoostsLimit = 5;
      } else if (pkgName.includes('vàng') || pkgName.includes('gold') || pkgName.includes('pro')) {
        spotlightBoostsLimit = 2;
      } else if (pkgName.includes('bạc') || pkgName.includes('silver')) {
        spotlightBoostsLimit = 1;
      } else {
        spotlightBoostsLimit = 1;
      }
    }

    const subStart = sub.startAt || sub.createdAt || new Date(0);
    const spotlightBoostsUsed = (this.prisma.listingBoostHistory as any)?.count
      ? await this.prisma.listingBoostHistory.count({
          where: {
            userId,
            isFree: true,
            createdAt: { gte: subStart },
          },
        })
      : 0;
    const spotlightBoostsRemaining = Math.max(0, spotlightBoostsLimit - spotlightBoostsUsed);

    return {
      subscriptionId: sub.id,
      packageName: sub.membershipPackage?.name,
      freeActivationsUsed,
      freeQuotaLimit,
      freeActivationsRemaining,
      allowedTier: freeListing?.allowedTier ?? null,
      discountPercent: discount ? Number(discount.value) : 0,
      voucherBenefitAmount: voucher ? Number(voucher.value) : 0,
      subscriptionEndAt: sub.endAt,
      spotlightBoostsLimit,
      spotlightBoostsUsed,
      spotlightBoostsRemaining,
    };
  }

  /**
   * Atomically consumes one free-activation quota slot for targetTier inside a tx.
   * Returns true if consumed (listing is free), false if quota exhausted or tier too high.
   */
  async tryConsumeQuotaActivation(
    subscriptionId: string,
    targetTier: ListingPackageTier,
    entitlement: ActiveEntitlement,
    tx: any,
  ): Promise<boolean> {
    if (!entitlement.allowedTier) return false;
    if (TIER_PRIORITY[targetTier] > TIER_PRIORITY[entitlement.allowedTier]) return false;
    if (entitlement.freeActivationsUsed >= entitlement.freeQuotaLimit) return false;

    const result = await tx.subscription.updateMany({
      where: { id: subscriptionId, freeActivationsUsed: { lt: entitlement.freeQuotaLimit } },
      data: { freeActivationsUsed: { increment: 1 } },
    });
    return result.count === 1;
  }

  /**
   * Server-authoritative price calculation: baseAmount → apply membership discount → apply voucher.
   * Never trusts client-provided amounts.
   */
  calculatePrice(
    baseAmount: number,
    entitlement: ActiveEntitlement | null,
    voucherAmount: number,
  ): PriceCalculation {
    const discountPercent = entitlement?.discountPercent ?? 0;
    const discountAmount = Math.round((baseAmount * discountPercent) / 100);
    const afterDiscount = baseAmount - discountAmount;
    const finalAmount = Math.max(0, afterDiscount - voucherAmount);
    return { baseAmount, discountPercent, discountAmount, voucherAmount, finalAmount };
  }

  /** Issues a MembershipVoucher inside a Prisma tx after subscription creation. Not retroactive. */
  async issueVoucher(
    tx: any,
    userId: string,
    subscriptionId: string,
    voucherBenefitAmount: number,
    expiresAt: Date,
  ): Promise<void> {
    if (voucherBenefitAmount <= 0) return;
    await tx.membershipVoucher.create({
      data: { userId, subscriptionId, amount: voucherBenefitAmount, status: VoucherStatus.ACTIVE, expiresAt },
    });
    this.logger.log(`Issued voucher user=${userId} sub=${subscriptionId} amount=${voucherBenefitAmount}`);
  }

  /** Returns user's MembershipVouchers, filtered by status if specified (or all), with stale ones expired. */
  async getUserVouchers(userId: string, status?: string) {
    const now = new Date();
    await this.prisma.membershipVoucher.updateMany({
      where: { userId, status: VoucherStatus.ACTIVE, expiresAt: { lte: now } },
      data: { status: VoucherStatus.EXPIRED },
    });

    const where: any = { userId };
    if (status === 'USED') {
      where.status = VoucherStatus.USED;
    } else if (status === 'EXPIRED') {
      where.status = VoucherStatus.EXPIRED;
    } else if (status === 'all') {
      // return all statuses
    } else {
      where.status = VoucherStatus.ACTIVE;
      where.expiresAt = { gt: now };
    }

    const vouchers = await this.prisma.membershipVoucher.findMany({
      where,
      select: {
        id: true,
        amount: true,
        status: true,
        expiresAt: true,
        usedAt: true,
        createdAt: true,
        subscriptionId: true,
      },
      orderBy: [{ status: 'asc' }, { expiresAt: 'asc' }],
    });

    return vouchers.map((v) => ({
      id: v.id,
      amount: Number(v.amount),
      status: v.status,
      expiresAt: v.expiresAt,
      usedAt: v.usedAt,
      createdAt: v.createdAt,
      subscriptionId: v.subscriptionId,
    }));
  }

  /** Returns authenticated user's active eligible MembershipVouchers. Expires stale ones. */
  async getActiveVouchers(userId: string) {
    return this.getUserVouchers(userId, 'ACTIVE');
  }

  /** Read-only voucher validation; returns amount. */
  async validateVoucher(voucherId: string, userId: string): Promise<number> {
    const now = new Date();
    const v = await this.prisma.membershipVoucher.findFirst({
      where: { id: voucherId, userId, status: VoucherStatus.ACTIVE, expiresAt: { gt: now } },
      select: { amount: true },
    });
    if (!v) throw new BadRequestException('Voucher không hợp lệ, đã được sử dụng, hoặc đã hết hạn.');
    return Number(v.amount);
  }

  /**
   * Atomically marks voucher USED inside a Prisma tx AFTER wallet debit succeeds.
   * Returns consumed amount. Throws if voucher no longer valid.
   */
  async consumeVoucher(
    tx: any,
    voucherId: string,
    userId: string,
    listingPackagePurchaseId: string,
  ): Promise<number> {
    const now = new Date();
    const result = await tx.membershipVoucher.updateMany({
      where: { id: voucherId, userId, status: VoucherStatus.ACTIVE, expiresAt: { gt: now } },
      data: { status: VoucherStatus.USED, usedAt: now, listingPackagePurchaseId },
    });
    if (result.count !== 1) throw new BadRequestException('Voucher không hợp lệ, đã được sử dụng, hoặc đã hết hạn.');
    const v = await tx.membershipVoucher.findUnique({ where: { id: voucherId }, select: { amount: true } });
    return Number(v.amount);
  }
}
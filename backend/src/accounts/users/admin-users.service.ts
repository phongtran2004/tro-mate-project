import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { paginate } from '../../common/interfaces/paginated-result.interface';
import { rethrowPrismaError } from '../../common/prisma-error.util';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateUserStatusDto, UserQueryDto } from '../dto/account.dto';

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}
  async findAll(query: UserQueryDto) {
    const where: Prisma.UserWhereInput = {
      role: query.role,
      status: query.status,
    };

    if (query.userType === 'LANDLORD') {
      where.role = 'USER';
      where.OR = [
        { properties: { some: {} } },
        { listings: { some: {} } },
      ];
    } else if (query.userType === 'TENANT') {
      where.role = 'USER';
      where.properties = { none: {} };
      where.listings = { none: {} };
    } else if (query.userType === 'ADMIN') {
      where.role = 'ADMIN';
    } else if (query.userType === 'LOCKED') {
      where.status = 'BANNED';
    }

    if (query.search) {
      const searchCondition = [
        { fullName: { contains: query.search, mode: 'insensitive' as const } },
        { email: { contains: query.search, mode: 'insensitive' as const } },
        { phoneNumber: { number: { contains: query.search } } },
      ];
      if (where.OR) {
        where.AND = [{ OR: searchCondition }];
      } else {
        where.OR = searchCondition;
      }
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          fullName: true,
          email: true,
          avatarUrl: true,
          role: true,
          status: true,
          phoneNumber: { select: { number: true } },
          wallet: { select: { balance: true } },
          _count: {
            select: { listings: true, properties: true, submittedReports: true },
          },
          createdAt: true,
          updatedAt: true,
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return paginate(
      items.map((user) => ({
        ...user,
        phoneVerified: user.phoneNumber !== null,
        walletBalance: user.wallet?.balance ? Number(user.wallet.balance) : 0,
        listingsCount: user._count?.listings || 0,
        propertiesCount: user._count?.properties || 0,
      })),
      total,
      query.page,
      query.limit,
    );
  }

  async getStats() {
    const [
      totalUsers,
      adminsCount,
      landlordsCount,
      tenantsCount,
      lockedUsersCount,
      totalListings,
      pendingListings,
      publishedListings,
      hiddenListings,
      rejectedListings,
      expiredListings,
      draftListings,
      totalReports,
      pendingReports,
      resolvedReports,
      rejectedReports,
      revenueResult,
      totalDepositResult,
      vipDiamondCount,
      vipGoldCount,
      vipSilverCount,
      normalCount,
      verifiedListings,
      pendingVerificationsCount,
      rejectedVerificationsCount,
      totalDossiersCount,
    ] = await this.prisma.$transaction([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { role: 'ADMIN' } }),
      this.prisma.user.count({
        where: {
          role: 'USER',
          OR: [{ properties: { some: {} } }, { listings: { some: {} } }],
        },
      }),
      this.prisma.user.count({
        where: {
          role: 'USER',
          properties: { none: {} },
          listings: { none: {} },
        },
      }),
      this.prisma.user.count({ where: { status: 'BANNED' } }),
      this.prisma.listing.count(),
      this.prisma.listing.count({ where: { status: 'PENDING' } }),
      this.prisma.listing.count({ where: { status: 'PUBLISHED' } }),
      this.prisma.listing.count({ where: { status: 'HIDDEN' } }),
      this.prisma.listing.count({ where: { status: 'REJECTED' } }),
      this.prisma.listing.count({ where: { status: 'EXPIRED' } }),
      this.prisma.listing.count({ where: { status: 'DRAFT' } }),
      this.prisma.report.count(),
      this.prisma.report.count({ where: { status: 'PENDING' } }),
      this.prisma.report.count({ where: { status: 'RESOLVED' } }),
      this.prisma.report.count({ where: { status: 'REJECTED' } }),
      this.prisma.transaction.aggregate({
        where: {
          status: 'COMPLETED',
          type: { in: ['MEMBERSHIP_PAYMENT', 'LISTING_PACKAGE_PAYMENT'] },
        },
        _sum: { amount: true },
      }),
      this.prisma.transaction.aggregate({
        where: {
          status: 'COMPLETED',
          type: 'DEPOSIT',
        },
        _sum: { amount: true },
      }),
      this.prisma.listing.count({ where: { vipTier: 'VIP_DIAMOND' } }),
      this.prisma.listing.count({ where: { vipTier: 'VIP_GOLD' } }),
      this.prisma.listing.count({ where: { vipTier: 'VIP_SILVER' } }),
      this.prisma.listing.count({ where: { vipTier: 'NORMAL' } }),
      this.prisma.listing.count({
        where: {
          OR: [{ isVerified: true }, { verificationStatus: 'VERIFIED' }],
        },
      }),
      this.prisma.listing.count({ where: { verificationStatus: 'PENDING' } }),
      this.prisma.listing.count({ where: { verificationStatus: 'REJECTED' } }),
      this.prisma.listing.count({
        where: {
          OR: [
            { isVerified: true },
            { verificationStatus: { in: ['PENDING', 'VERIFIED', 'REJECTED'] } },
            { verificationNote: { not: null } },
          ],
        },
      }),
    ]);

    return {
      totalUsers,
      adminsCount,
      landlordsCount,
      tenantsCount,
      lockedUsersCount,
      totalListings,
      pendingListings,
      publishedListings,
      hiddenListings,
      rejectedListings,
      expiredListings,
      draftListings,
      totalReports,
      pendingReports,
      resolvedReports,
      rejectedReports,
      totalRevenue: Number(revenueResult._sum.amount || 0),
      totalDeposited: Number(totalDepositResult._sum.amount || 0),
      vipDiamondCount,
      vipGoldCount,
      vipSilverCount,
      normalCount,
      verifiedListings,
      pendingVerificationsCount,
      rejectedVerificationsCount,
      totalDossiersCount,
    };
  }

  async getTransactions(query: any = {}) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.TransactionWhereInput = {
      ...(query.type && { type: query.type }),
      ...(query.status && { status: query.status }),
      ...(query.search && {
        OR: [
          { referenceCode: { contains: query.search, mode: 'insensitive' } },
          { wallet: { user: { fullName: { contains: query.search, mode: 'insensitive' } } } },
          { wallet: { user: { phoneNumber: { number: { contains: query.search } } } } },
        ],
      }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          wallet: {
            include: {
              user: {
                select: {
                  id: true,
                  fullName: true,
                  email: true,
                  phoneNumber: { select: { number: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return paginate(
      items.map((tx) => ({
        ...tx,
        orderCode: tx.orderCode ? tx.orderCode.toString() : null,
        amount: Number(tx.amount),
        userName: tx.wallet?.user?.fullName || 'Người dùng',
        userPhone: tx.wallet?.user?.phoneNumber?.number || '',
        userEmail: tx.wallet?.user?.email || '',
      })),
      total,
      page,
      limit,
    );
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        fullName: true,
        email: true,
        avatarUrl: true,
        role: true,
        status: true,
        phoneNumber: { select: { number: true } },
        wallet: true,
        _count: {
          select: { properties: true, listings: true, submittedReports: true },
        },
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!user) throw new NotFoundException('Không tìm thấy thông tin người dùng');
    return { ...user, phoneVerified: user.phoneNumber !== null };
  }
  async updateStatus(id: string, dto: UpdateUserStatusDto) {
    try {
      return await this.prisma.user.update({ where: { id }, data: dto });
    } catch (error) {
      rethrowPrismaError(error, 'User');
    }
  }
}

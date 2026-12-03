import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { paginate } from '../../common/interfaces/paginated-result.interface';
import { rethrowPrismaError } from '../../common/prisma-error.util';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateUserStatusDto } from '../dto/account.dto';
import { adminRangeStart, sinceFilter, type AdminRangeKey } from './admin-range';
import {
  AdminTransactionQueryDto,
  AdminUserQueryDto,
  REVENUE_PSEUDO_TYPE,
  REVENUE_TRANSACTION_TYPES,
} from './dto/admin-query.dto';

const LANDLORD_WHERE: Prisma.UserWhereInput = {
  role: 'USER',
  OR: [{ properties: { some: {} } }, { listings: { some: {} } }],
};
const TENANT_WHERE: Prisma.UserWhereInput = {
  role: 'USER',
  properties: { none: {} },
  listings: { none: {} },
};
const REVENUE_WHERE: Prisma.TransactionWhereInput = {
  status: 'COMPLETED',
  type: { in: REVENUE_TRANSACTION_TYPES },
};
const DEPOSIT_WHERE: Prisma.TransactionWhereInput = {
  status: 'COMPLETED',
  type: 'DEPOSIT',
};

/** Kết quả count là số; kết quả aggregate là { _sum: { amount: Decimal } }. */
function toFigure(value: unknown): number {
  if (typeof value === 'number') return value;
  const amount = (value as { _sum?: { amount?: unknown } } | null)?._sum?.amount;
  return Number(amount ?? 0);
}

/**
 * Điều kiện lọc danh sách giao dịch admin: loại (kể cả loại gộp REVENUE), trạng thái, từ khóa, khoảng thời gian.
 * Dùng chung cho cả danh sách lẫn tổng tiền để con số trên thẻ khớp đúng số dòng hiển thị.
 */
export function buildAdminTransactionWhere(
  query: Partial<AdminTransactionQueryDto>,
  now: Date = new Date(),
): Prisma.TransactionWhereInput {
  const where: Prisma.TransactionWhereInput = {
    ...sinceFilter('createdAt', adminRangeStart(query.range, now)),
  };
  if (query.type === REVENUE_PSEUDO_TYPE) where.type = { in: REVENUE_TRANSACTION_TYPES };
  else if (query.type) where.type = query.type;
  if (query.status) where.status = query.status;
  if (query.search) {
    where.OR = [
      { referenceCode: { contains: query.search, mode: 'insensitive' } },
      { wallet: { user: { fullName: { contains: query.search, mode: 'insensitive' } } } },
      { wallet: { user: { phoneNumber: { number: { contains: query.search } } } } },
    ];
  }
  return where;
}

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}
  async findAll(query: AdminUserQueryDto, now: Date = new Date()) {
    const where: Prisma.UserWhereInput = {
      role: query.role,
      status: query.status,
      // Thẻ "Thành viên mới" mở danh sách này với ?range=, lọc theo ngày đăng ký
      ...sinceFilter('createdAt', adminRangeStart(query.range, now)),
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

  /**
   * Số liệu trang tổng quan admin.
   * - Các trường cũ (totalUsers, totalRevenue, publishedListings...) giữ nguyên ý nghĩa: toàn thời gian / hiện tại.
   * - Các trường theo khoảng (newUsers, revenue, deposited, newListings, reportsCreated...) tính với createdAt >= mốc
   *   của ?range= (mặc định all). Trạng thái hiện tại (tin đang hiển thị, khiếu nại chờ, chờ xác thực) không phụ thuộc khoảng.
   */
  async getStats(range: AdminRangeKey = 'all', now: Date = new Date()) {
    const start = adminRangeStart(range, now);
    const since = sinceFilter('createdAt', start);
    const p = this.prisma;

    const queries = {
      // Toàn thời gian / hiện tại (giữ tương thích)
      totalUsers: p.user.count(),
      adminsCount: p.user.count({ where: { role: 'ADMIN' } }),
      landlordsCount: p.user.count({ where: LANDLORD_WHERE }),
      tenantsCount: p.user.count({ where: TENANT_WHERE }),
      lockedUsersCount: p.user.count({ where: { status: 'BANNED' } }),
      totalListings: p.listing.count(),
      pendingListings: p.listing.count({ where: { status: 'PENDING' } }),
      publishedListings: p.listing.count({ where: { status: 'PUBLISHED' } }),
      hiddenListings: p.listing.count({ where: { status: 'HIDDEN' } }),
      rejectedListings: p.listing.count({ where: { status: 'REJECTED' } }),
      expiredListings: p.listing.count({ where: { status: 'EXPIRED' } }),
      draftListings: p.listing.count({ where: { status: 'DRAFT' } }),
      totalReports: p.report.count(),
      pendingReports: p.report.count({ where: { status: 'PENDING' } }),
      resolvedReports: p.report.count({ where: { status: 'RESOLVED' } }),
      rejectedReports: p.report.count({ where: { status: 'REJECTED' } }),
      totalRevenue: p.transaction.aggregate({ where: REVENUE_WHERE, _sum: { amount: true } }),
      totalDeposited: p.transaction.aggregate({ where: DEPOSIT_WHERE, _sum: { amount: true } }),
      vipDiamondCount: p.listing.count({ where: { vipTier: 'VIP_DIAMOND' } }),
      vipGoldCount: p.listing.count({ where: { vipTier: 'VIP_GOLD' } }),
      vipSilverCount: p.listing.count({ where: { vipTier: 'VIP_SILVER' } }),
      normalCount: p.listing.count({ where: { vipTier: 'NORMAL' } }),
      verifiedListings: p.listing.count({
        where: { OR: [{ isVerified: true }, { verificationStatus: 'VERIFIED' }] },
      }),
      pendingVerificationsCount: p.listing.count({ where: { verificationStatus: 'PENDING' } }),
      rejectedVerificationsCount: p.listing.count({ where: { verificationStatus: 'REJECTED' } }),
      totalDossiersCount: p.listing.count({
        where: {
          OR: [
            { isVerified: true },
            { verificationStatus: { in: ['PENDING', 'VERIFIED', 'REJECTED'] } },
            { verificationNote: { not: null } },
          ],
        },
      }),

      // Theo khoảng thời gian ?range=
      newUsers: p.user.count({ where: since }),
      newLandlords: p.user.count({ where: { ...LANDLORD_WHERE, ...since } }),
      newTenants: p.user.count({ where: { ...TENANT_WHERE, ...since } }),
      newAdmins: p.user.count({ where: { role: 'ADMIN', ...since } }),
      newLockedUsers: p.user.count({ where: { status: 'BANNED', ...since } }),
      newListings: p.listing.count({ where: since }),
      reportsCreated: p.report.count({ where: since }),
      reportsResolved: p.report.count({
        where: { status: 'RESOLVED', ...sinceFilter('resolvedAt', start) },
      }),
      revenue: p.transaction.aggregate({ where: { ...REVENUE_WHERE, ...since }, _sum: { amount: true } }),
      deposited: p.transaction.aggregate({ where: { ...DEPOSIT_WHERE, ...since }, _sum: { amount: true } }),
      transactionsCount: p.transaction.count({ where: since }),
    } satisfies Record<string, Prisma.PrismaPromise<unknown>>;

    const keys = Object.keys(queries) as Array<keyof typeof queries>;
    const results: unknown[] = await this.prisma.$transaction(keys.map((key) => queries[key]));
    const figures = Object.fromEntries(keys.map((key, i) => [key, toFigure(results[i])])) as Record<
      keyof typeof queries,
      number
    >;

    return {
      ...figures,
      range,
      since: start ? start.toISOString() : null,
    };
  }

  async getTransactions(query: Partial<AdminTransactionQueryDto> = {}, now: Date = new Date()) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const where = buildAdminTransactionWhere(query, now);

    const [items, total, sum] = await this.prisma.$transaction([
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
      this.prisma.transaction.aggregate({ where, _sum: { amount: true } }),
    ]);

    return {
      ...paginate(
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
      ),
      // Tổng tiền của TOÀN BỘ giao dịch khớp bộ lọc (không chỉ trang hiện tại), để đối chiếu với thẻ tổng
      totalAmount: toFigure(sum),
      range: query.range ?? 'all',
    };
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

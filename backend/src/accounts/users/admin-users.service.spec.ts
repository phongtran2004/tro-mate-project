import 'reflect-metadata';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Prisma } from '@prisma/client';
import { AdminUsersService, buildAdminTransactionWhere } from './admin-users.service';
import { adminRangeStart, isAdminRangeKey, sinceFilter } from './admin-range';
import { AdminStatsQueryDto, AdminTransactionQueryDto, AdminUserQueryDto } from './dto/admin-query.dto';

// 2026-12-03 10:00 giờ VN = 03:00 UTC
const NOW = new Date('2026-12-03T03:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;

describe('adminRangeStart (giờ Việt Nam, khớp frontend rangeStart)', () => {
  it('today = 00:00 giờ VN hôm nay', () => {
    expect(adminRangeStart('today', NOW)?.toISOString()).toBe('2026-12-02T17:00:00.000Z');
  });

  it('today khi UTC còn là hôm trước nhưng VN đã sang ngày mới', () => {
    // 2026-12-02 18:30 UTC = 2026-12-03 01:30 giờ VN
    expect(adminRangeStart('today', new Date('2026-12-02T18:30:00.000Z'))?.toISOString()).toBe(
      '2026-12-02T17:00:00.000Z',
    );
  });

  it('7d / 30d lùi đúng số ngày tính từ hiện tại', () => {
    expect(adminRangeStart('7d', NOW)?.getTime()).toBe(NOW.getTime() - 7 * DAY);
    expect(adminRangeStart('30d', NOW)?.getTime()).toBe(NOW.getTime() - 30 * DAY);
  });

  it('month = 00:00 giờ VN ngày 1 của tháng VN hiện tại', () => {
    expect(adminRangeStart('month', NOW)?.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    // 2026-11-30 18:00 UTC đã là 01/12 giờ VN → tháng 12
    expect(adminRangeStart('month', new Date('2026-11-30T18:00:00.000Z'))?.toISOString()).toBe(
      '2026-11-30T17:00:00.000Z',
    );
  });

  it('all / không truyền = không giới hạn', () => {
    expect(adminRangeStart('all', NOW)).toBeNull();
    expect(adminRangeStart(undefined, NOW)).toBeNull();
  });

  it('isAdminRangeKey và sinceFilter', () => {
    expect(isAdminRangeKey('30d')).toBe(true);
    expect(isAdminRangeKey('90d')).toBe(false);
    expect(sinceFilter('createdAt', null)).toEqual({});
    const start = new Date('2026-12-01T00:00:00.000Z');
    expect(sinceFilter('createdAt', start)).toEqual({ createdAt: { gte: start } });
  });
});

describe('DTO range (class-validator IsIn)', () => {
  it('chấp nhận các khoảng hợp lệ, từ chối giá trị lạ', async () => {
    for (const range of ['today', '7d', '30d', 'month', 'all']) {
      expect(await validate(plainToInstance(AdminStatsQueryDto, { range }))).toHaveLength(0);
    }
    expect(await validate(plainToInstance(AdminStatsQueryDto, { range: '1y' }))).not.toHaveLength(0);
    expect(await validate(plainToInstance(AdminUserQueryDto, { range: 'week' }))).not.toHaveLength(0);
  });

  it('giao dịch: nhận loại gộp REVENUE, từ chối loại lạ', async () => {
    expect(await validate(plainToInstance(AdminTransactionQueryDto, { type: 'REVENUE', range: '7d' }))).toHaveLength(0);
    expect(await validate(plainToInstance(AdminTransactionQueryDto, { type: 'DEPOSIT', status: 'COMPLETED' }))).toHaveLength(0);
    expect(await validate(plainToInstance(AdminTransactionQueryDto, { type: 'FOO' }))).not.toHaveLength(0);
    expect(await validate(plainToInstance(AdminTransactionQueryDto, { status: 'DONE' }))).not.toHaveLength(0);
  });
});

describe('buildAdminTransactionWhere', () => {
  it('REVENUE = gói Hội viên + gói đăng tin, kèm mốc thời gian', () => {
    const where = buildAdminTransactionWhere({ type: 'REVENUE', status: 'COMPLETED', range: '7d' }, NOW);
    expect(where.type).toEqual({ in: ['MEMBERSHIP_PAYMENT', 'LISTING_PACKAGE_PAYMENT'] });
    expect(where.status).toBe('COMPLETED');
    expect(where.createdAt).toEqual({ gte: new Date(NOW.getTime() - 7 * DAY) });
  });

  it('không có range → không lọc thời gian; loại thường giữ nguyên', () => {
    const where = buildAdminTransactionWhere({ type: 'DEPOSIT' }, NOW);
    expect(where.type).toBe('DEPOSIT');
    expect(where.createdAt).toBeUndefined();
    expect(where.OR).toBeUndefined();
  });

  it('tìm kiếm theo mã GD / tên / SĐT', () => {
    const where = buildAdminTransactionWhere({ search: 'abc' }, NOW);
    expect(where.OR).toHaveLength(3);
  });
});

describe('AdminUsersService', () => {
  let service: AdminUsersService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      user: { count: vi.fn(async () => 7), findMany: vi.fn(async () => []) },
      listing: { count: vi.fn(async () => 5) },
      report: { count: vi.fn(async () => 3) },
      transaction: {
        count: vi.fn(async () => 11),
        findMany: vi.fn(async () => []),
        aggregate: vi.fn(async () => ({ _sum: { amount: new Prisma.Decimal(150000) } })),
      },
      $transaction: vi.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
    };
    service = new AdminUsersService(prisma);
  });

  const callsWithCreatedAt = (fn: any) =>
    fn.mock.calls.filter((args: any[]) => JSON.stringify(args[0] ?? {}).includes('createdAt'));

  it('getStats mặc định (all): không lọc thời gian, giữ đủ trường cũ, echo range', async () => {
    const stats = await service.getStats(undefined, NOW);
    expect(stats.range).toBe('all');
    expect(stats.since).toBeNull();
    for (const key of ['totalUsers', 'publishedListings', 'pendingReports', 'totalRevenue', 'totalDeposited', 'totalDossiersCount']) {
      expect(stats).toHaveProperty(key);
    }
    expect(stats.totalRevenue).toBe(150000);
    expect(stats.newUsers).toBe(7);
    expect(callsWithCreatedAt(prisma.user.count)).toHaveLength(0);
    expect(callsWithCreatedAt(prisma.transaction.aggregate)).toHaveLength(0);
  });

  it('getStats(30d): số theo khoảng có createdAt >= mốc, số trạng thái hiện tại thì không', async () => {
    const start = new Date(NOW.getTime() - 30 * DAY);
    const stats = await service.getStats('30d', NOW);
    expect(stats.range).toBe('30d');
    expect(stats.since).toBe(start.toISOString());

    // Thành viên mới: 1 tổng + 4 nhóm (chủ trọ, khách thuê, admin, bị khóa)
    const userCalls = callsWithCreatedAt(prisma.user.count);
    expect(userCalls).toHaveLength(5);
    for (const [args] of userCalls) expect(args.where.createdAt).toEqual({ gte: start });

    // Tin mới (createdAt); tin đang hiển thị không lọc thời gian
    const listingCalls = callsWithCreatedAt(prisma.listing.count);
    expect(listingCalls).toHaveLength(1);
    const publishedCall = prisma.listing.count.mock.calls.find((a: any[]) => a[0]?.where?.status === 'PUBLISHED');
    expect(publishedCall[0].where.createdAt).toBeUndefined();

    // Khiếu nại phát sinh theo createdAt, đã giải quyết theo resolvedAt; khiếu nại chờ thì không lọc
    expect(callsWithCreatedAt(prisma.report.count)).toHaveLength(1);
    const resolvedInRange = prisma.report.count.mock.calls.find((a: any[]) => a[0]?.where?.resolvedAt);
    expect(resolvedInRange[0].where).toEqual({ status: 'RESOLVED', resolvedAt: { gte: start } });
    const pendingCall = prisma.report.count.mock.calls.find((a: any[]) => a[0]?.where?.status === 'PENDING');
    expect(pendingCall[0].where.createdAt).toBeUndefined();

    // Doanh thu + tiền nạp theo khoảng; số giao dịch theo khoảng
    const aggCalls = callsWithCreatedAt(prisma.transaction.aggregate);
    expect(aggCalls).toHaveLength(2);
    expect(aggCalls.map(([a]: any[]) => a.where.type)).toEqual([
      { in: ['MEMBERSHIP_PAYMENT', 'LISTING_PACKAGE_PAYMENT'] },
      'DEPOSIT',
    ]);
    for (const [args] of aggCalls) expect(args.where.status).toBe('COMPLETED');
    expect(callsWithCreatedAt(prisma.transaction.count)).toHaveLength(1);
    expect(stats.revenue).toBe(150000);
    expect(stats.transactionsCount).toBe(11);
  });

  it('findAll lọc theo ngày đăng ký khi có range, kết hợp được với nhóm người dùng', async () => {
    const query = Object.assign(new AdminUserQueryDto(), { range: 'today', userType: 'LANDLORD', page: 1, limit: 15 });
    await service.findAll(query, NOW);
    const where = prisma.user.count.mock.calls[0][0].where;
    expect(where.createdAt).toEqual({ gte: new Date('2026-12-02T17:00:00.000Z') });
    expect(where.role).toBe('USER');
    expect(where.OR).toHaveLength(2);
  });

  it('findAll không có range thì không lọc thời gian', async () => {
    await service.findAll(Object.assign(new AdminUserQueryDto(), { page: 1, limit: 15 }), NOW);
    expect(prisma.user.count.mock.calls[0][0].where.createdAt).toBeUndefined();
  });

  it('getTransactions: danh sách, đếm và tổng tiền dùng CHUNG điều kiện lọc', async () => {
    const res = await service.getTransactions({ type: 'REVENUE', status: 'COMPLETED', range: 'month', page: 1, limit: 15 }, NOW);
    const listWhere = prisma.transaction.findMany.mock.calls[0][0].where;
    const countWhere = prisma.transaction.count.mock.calls[0][0].where;
    const sumWhere = prisma.transaction.aggregate.mock.calls[0][0].where;
    expect(countWhere).toEqual(listWhere);
    expect(sumWhere).toEqual(listWhere);
    expect(listWhere.createdAt).toEqual({ gte: new Date('2026-11-30T17:00:00.000Z') });
    expect(res.meta.total).toBe(11);
    expect(res.totalAmount).toBe(150000);
    expect(res.range).toBe('month');
  });
});

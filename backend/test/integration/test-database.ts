import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

/** Kiểm thử tích hợp chỉ chạy khi có cơ sở dữ liệu kiểm thử; không có thì cả bộ được bỏ qua. */
export const hasTestDatabase = Boolean(TEST_DATABASE_URL);

/**
 * Mở kết nối tới cơ sở dữ liệu kiểm thử. Từ chối mọi cơ sở dữ liệu có tên không kết thúc bằng
 * "_test" để không bao giờ ghi nhầm dữ liệu thử vào cơ sở dữ liệu phát triển hay vận hành.
 */
export function createTestPrisma(): PrismaClient {
  if (!TEST_DATABASE_URL) throw new Error('TEST_DATABASE_URL is not set');
  const databaseName = new URL(TEST_DATABASE_URL).pathname.replace(/^\//, '');
  if (!databaseName.endsWith('_test')) {
    throw new Error(
      `Refusing to run integration tests on "${databaseName}": the database name must end with "_test".`,
    );
  }
  return new PrismaClient({ datasources: { db: { url: TEST_DATABASE_URL } } });
}

export interface TestLandlord {
  userId: string;
  walletId: string;
  propertyId: string;
  roomId: string;
}

/** Tạo một chủ trọ độc lập (người dùng + ví + dãy trọ + phòng) cho một ca kiểm thử. */
export async function createLandlord(
  prisma: PrismaClient,
  options: { balance?: number; bankAccountNumber?: string } = {},
): Promise<TestLandlord> {
  const tag = randomUUID().slice(0, 8);
  const user = await prisma.user.create({
    data: {
      fullName: `Chủ trọ thử ${tag}`,
      email: `landlord-${tag}@integration.test`,
      bankCode: 'MB',
      bankName: 'MBBank',
      bankAccountNumber: options.bankAccountNumber ?? '0987654321',
      bankAccountHolder: 'NGUYEN VAN THU',
    },
  });
  const wallet = await prisma.wallet.create({
    data: { userId: user.id, balance: options.balance ?? 0 },
  });
  const property = await prisma.property.create({
    data: {
      name: `Dãy trọ thử ${tag}`,
      address: '12 Nguyễn Văn Bảo',
      ward: 'Phường 4',
      district: 'Quận Gò Vấp',
      province: 'TP. Hồ Chí Minh',
      latitude: 10.8221,
      longitude: 106.6868,
      ownerId: user.id,
    },
  });
  const room = await prisma.room.create({
    data: {
      roomNumber: `P-${tag}`,
      floor: 1,
      area: 25,
      maxOccupants: 2,
      roomType: 'STUDIO',
      rentalType: 'PRIVATE',
      propertyId: property.id,
    },
  });
  return { userId: user.id, walletId: wallet.id, propertyId: property.id, roomId: room.id };
}

export async function createListing(
  prisma: PrismaClient,
  landlord: TestLandlord,
  data: Record<string, unknown> = {},
) {
  // mỗi tin thuộc một phòng riêng
  const room = await prisma.room.create({
    data: {
      roomNumber: `P-${randomUUID().slice(0, 8)}`,
      floor: 1,
      area: 25,
      maxOccupants: 2,
      roomType: 'STUDIO',
      rentalType: 'PRIVATE',
      propertyId: landlord.propertyId,
    },
  });
  return prisma.listing.create({
    data: {
      title: 'Phòng trọ kiểm thử tích hợp',
      description: 'Phòng dùng cho kiểm thử tích hợp, không phải tin thật.',
      rentalPrice: 3000000,
      deposit: 3000000,
      availableFrom: new Date(),
      status: 'PUBLISHED',
      publishedAt: new Date(),
      expiredAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      roomId: room.id,
      posterId: landlord.userId,
      ...data,
    } as any,
  });
}

/** Xóa toàn bộ dữ liệu của cơ sở dữ liệu kiểm thử (chỉ gọi được trên cơ sở dữ liệu "_test"). */
export async function resetTestDatabase(prisma: PrismaClient): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  `;
  if (tables.length === 0) return;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

/** Chạy n lời gọi đồng thời và trả về số lời gọi thành công / thất bại. */
export async function runConcurrently<T>(
  count: number,
  task: (index: number) => Promise<T>,
): Promise<{ fulfilled: T[]; rejected: unknown[] }> {
  const settled = await Promise.allSettled(Array.from({ length: count }, (_, i) => task(i)));
  return {
    fulfilled: settled
      .filter((r): r is PromiseFulfilledResult<Awaited<T>> => r.status === 'fulfilled')
      .map((r) => r.value),
    rejected: settled
      .filter((r): r is PromiseRejectedResult => r.status === 'rejected')
      .map((r) => r.reason),
  };
}

/**
 * Chi phí dịch vụ của một chủ trọ trên Trọ Mate (phần hàm thuần). Đây là các khoản chủ trọ trả cho nền
 * tảng: gói tin VIP và lượt đẩy tin (quảng cáo), gói hội viên. Tiền nạp và tiền rút không phải chi phí.
 */
import { Prisma, TransactionType } from '@prisma/client';

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Đầu tháng hiện tại theo giờ Việt Nam (UTC+7), dùng cho số liệu "tháng này". */
export function vnMonthStart(now: Date): Date {
  const local = new Date(now.getTime() + VN_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - VN_OFFSET_MS);
}

export const SPENDING_TYPES: TransactionType[] = [
  TransactionType.LISTING_PACKAGE_PAYMENT,
  TransactionType.MEMBERSHIP_PAYMENT,
];

export interface SpendingBreakdown {
  /** Gói tin VIP và lượt đẩy tin. */
  advertising: number;
  /** Gói hội viên. */
  membership: number;
  total: number;
}

export interface SpendingRow {
  type: TransactionType;
  _sum: { amount: Prisma.Decimal | number | string | null };
}

export function summarizeSpending(rows: SpendingRow[]): SpendingBreakdown {
  const sumOf = (type: TransactionType) =>
    rows.filter((row) => row.type === type).reduce((sum, row) => sum + Number(row._sum.amount ?? 0), 0);
  const advertising = sumOf(TransactionType.LISTING_PACKAGE_PAYMENT);
  const membership = sumOf(TransactionType.MEMBERSHIP_PAYMENT);
  return { advertising, membership, total: advertising + membership };
}

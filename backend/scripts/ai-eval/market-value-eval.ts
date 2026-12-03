/**
 * Đánh giá ngoại tuyến mô hình định giá theo mặt bằng (chỉ đọc dữ liệu, không ghi gì).
 *
 *   npx ts-node -r tsconfig-paths/register --transpile-only scripts/ai-eval/market-value-eval.ts
 *
 * Phương pháp "giấu một tin" (leave-one-out): với mỗi tin đã từng hiển thị (đang hiển thị hoặc đã hết
 * hạn), bỏ tin đó khỏi mẫu, dự đoán giá thuê của nó từ các tin còn lại rồi so với giá thật:
 *   (a) Cách cũ: trung vị TỔNG giá thuê của nhóm tương tự (price-insight.ts).
 *   (b) Cách mới: trung vị GIÁ/M² theo thứ bậc nhóm, có hiệu chỉnh loại phòng, × diện tích (market-value.ts).
 *
 * Chỉ số: MAPE (sai số phần trăm tuyệt đối trung bình), trung vị APE, tỉ lệ dự đoán lệch không quá ±15%
 * và độ phủ (tỉ lệ tin mô hình đưa ra được dự đoán). Các chỉ số sai số còn được tính trên tập chung mà
 * cả hai cách đều dự đoán được, để so sánh công bằng.
 */
import { ListingStatus, PrismaClient, RoomType } from '@prisma/client';
import { ListingCandidate } from '../../src/ai/copilot/listing-matcher';
import { computePriceInsight, quantile } from '../../src/discovery/pricing/price-insight';
import { estimateMarketValue, MarketSample } from '../../src/discovery/pricing/market-value';

interface Prediction {
  id: string;
  actual: number;
  roomType: RoomType;
  old?: number;
  next?: number;
  scope?: string;
}

async function loadSamples(prisma: PrismaClient): Promise<MarketSample[]> {
  const rows = await prisma.listing.findMany({
    where: { status: { in: [ListingStatus.PUBLISHED, ListingStatus.EXPIRED] } },
    select: {
      id: true,
      rentalPrice: true,
      room: { select: { area: true, roomType: true, property: { select: { province: true, district: true } } } },
    },
  });
  return rows
    .map((row) => ({
      id: row.id,
      rentalPrice: Number(row.rentalPrice),
      area: row.room.area,
      roomType: row.room.roomType,
      province: row.room.property.province,
      district: row.room.property.district,
    }))
    .filter((sample) => sample.rentalPrice > 0 && sample.area > 0);
}

function metrics(pairs: Array<{ actual: number; predicted: number }>, total: number) {
  const ape = pairs.map(({ actual, predicted }) => Math.abs(predicted - actual) / actual).sort((a, b) => a - b);
  const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
  return {
    n: pairs.length,
    coverage: pct(pairs.length / Math.max(total, 1)),
    MAPE: pairs.length ? pct(ape.reduce((sum, value) => sum + value, 0) / ape.length) : '-',
    medianAPE: pairs.length ? pct(quantile(ape, 0.5)) : '-',
    within15: pairs.length ? pct(ape.filter((value) => value <= 0.15).length / ape.length) : '-',
  };
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const samples = await loadSamples(prisma);
    // Cách cũ nhận ListingCandidate nhưng chỉ dùng id, giá, loại phòng và khu vực
    const asCandidates = samples as unknown as ListingCandidate[];

    const predictions: Prediction[] = samples.map((sample) => {
      const target = { ...sample, price: sample.rentalPrice, excludeId: sample.id };
      const old = computePriceInsight(asCandidates, target);
      const next = estimateMarketValue(samples, target);
      return {
        id: sample.id,
        actual: sample.rentalPrice,
        roomType: sample.roomType,
        old: old?.median,
        next: next?.expectedPrice,
        scope: next?.scope,
      };
    });

    const total = predictions.length;
    const pairs = (list: Prediction[], key: 'old' | 'next') =>
      list.filter((p) => p[key] !== undefined).map((p) => ({ actual: p.actual, predicted: p[key]! }));
    const both = predictions.filter((p) => p.old !== undefined && p.next !== undefined);

    console.log(`Mẫu: ${total} tin (PUBLISHED + EXPIRED, có giá và diện tích)\n`);
    console.log('Toàn bộ tin mỗi mô hình dự đoán được:');
    console.table({
      '(a) Trung vị tổng giá': metrics(pairs(predictions, 'old'), total),
      '(b) Giá/m² theo thứ bậc': metrics(pairs(predictions, 'next'), total),
    });
    console.log(`Tập chung (cả hai cùng dự đoán được, n = ${both.length}):`);
    console.table({
      '(a) Trung vị tổng giá': metrics(pairs(both, 'old'), both.length),
      '(b) Giá/m² theo thứ bậc': metrics(pairs(both, 'next'), both.length),
    });

    console.log('Theo loại phòng (tập chung):');
    const byType: Record<string, unknown> = {};
    for (const type of [...new Set(both.map((p) => p.roomType))].sort()) {
      const list = both.filter((p) => p.roomType === type);
      const a = metrics(pairs(list, 'old'), list.length);
      const b = metrics(pairs(list, 'next'), list.length);
      byType[type] = { n: list.length, 'MAPE (a)': a.MAPE, 'MAPE (b)': b.MAPE, '±15% (a)': a.within15, '±15% (b)': b.within15 };
    }
    console.table(byType);

    console.log('Nhóm tham chiếu mô hình (b) đã dùng:');
    const scopes: Record<string, number> = {};
    for (const p of predictions) scopes[p.scope ?? 'KHÔNG ĐỦ DỮ LIỆU'] = (scopes[p.scope ?? 'KHÔNG ĐỦ DỮ LIỆU'] ?? 0) + 1;
    console.table(scopes);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

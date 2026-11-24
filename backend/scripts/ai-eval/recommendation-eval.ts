/**
 * Đánh giá ngoại tuyến hệ thống gợi ý (chỉ đọc dữ liệu, không ghi gì).
 *
 *   npx ts-node -r tsconfig-paths/register --transpile-only scripts/ai-eval/recommendation-eval.ts
 *
 * Phương pháp "giấu một tin" (leave-one-out): với mỗi người dùng có từ 3 tin đã lưu trở lên, giấu tin
 * được lưu GẦN NHẤT, dựng hồ sơ sở thích từ các hành vi còn lại, rồi xem tin bị giấu đứng thứ mấy
 * trong danh sách gợi ý. So với cách xếp mặc định của sàn (hạng VIP, xác thực, mới nhất).
 *
 * Chỉ số: Hit@5, Hit@10 (tỉ lệ tin bị giấu lọt vào 5 / 10 gợi ý đầu) và MRR (nghịch đảo thứ hạng trung bình).
 */
import { ListingStatus, PrismaClient } from '@prisma/client';
import { ListingCandidate } from '../../src/ai/copilot/listing-matcher';
import {
  buildProfile,
  ListingSignal,
  scoreListing,
} from '../../src/discovery/recommendation/recommendation-engine';

const MIN_FAVORITES = 3;

async function loadCandidates(prisma: PrismaClient): Promise<ListingCandidate[]> {
  const rows = await prisma.listing.findMany({
    where: { status: ListingStatus.PUBLISHED },
    select: {
      id: true, title: true, description: true, rentalPrice: true, vipTier: true, priorityLevel: true,
      isVerified: true, aiTrustScore: true, publishedAt: true, posterId: true, spotlightExpiresAt: true,
      room: {
        select: {
          area: true, maxOccupants: true, roomType: true, rentalType: true,
          amenities: { select: { name: true } },
          property: { select: { province: true, district: true, address: true, latitude: true, longitude: true } },
        },
      },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    rentalPrice: Number(row.rentalPrice),
    area: row.room.area,
    maxOccupants: row.room.maxOccupants,
    roomType: row.room.roomType,
    rentalType: row.room.rentalType,
    amenityNames: row.room.amenities.map((a) => a.name),
    province: row.room.property.province,
    district: row.room.property.district,
    address: row.room.property.address,
    latitude: row.room.property.latitude,
    longitude: row.room.property.longitude,
    vipTier: row.vipTier,
    priorityLevel: row.priorityLevel,
    isVerified: row.isVerified,
    aiTrustScore: row.aiTrustScore,
    publishedAt: row.publishedAt,
    imageUrl: null,
    posterId: row.posterId,
    spotlightExpiresAt: row.spotlightExpiresAt,
  }));
}

function rankOf(ordered: ListingCandidate[], targetId: string): number {
  const index = ordered.findIndex((candidate) => candidate.id === targetId);
  return index < 0 ? Infinity : index + 1;
}

function summarise(label: string, ranks: number[]) {
  const n = ranks.length;
  const hit = (k: number) => ranks.filter((rank) => rank <= k).length;
  const mrr = ranks.reduce((sum, rank) => sum + (Number.isFinite(rank) ? 1 / rank : 0), 0) / Math.max(1, n);
  const pct = (count: number) => `${count}/${n} (${((count / Math.max(1, n)) * 100).toFixed(1)}%)`;
  console.log(`${label.padEnd(34)} Hit@5 ${pct(hit(5)).padEnd(16)} Hit@10 ${pct(hit(10)).padEnd(16)} MRR ${mrr.toFixed(3)}`);
  return { hitAt5: hit(5) / Math.max(1, n), hitAt10: hit(10) / Math.max(1, n), mrr };
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const candidates = await loadCandidates(prisma);
    const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
    const favorites = await prisma.favorite.findMany({ orderBy: { createdAt: 'asc' }, select: { userId: true, listingId: true, createdAt: true } });
    const interactions = await prisma.listingInteraction.findMany({
      where: { userId: { not: null }, type: { in: ['VIEW', 'LONG_VIEW', 'MAP_VIEW', 'SHARE', 'CONTACT'] } },
      select: { userId: true, listingId: true, type: true, createdAt: true },
    });

    const byUser = new Map<string, typeof favorites>();
    for (const favorite of favorites) {
      if (!byId.has(favorite.listingId)) continue; // tin không còn hiển thị
      byUser.set(favorite.userId, [...(byUser.get(favorite.userId) ?? []), favorite]);
    }

    const engineRanks: number[] = [];
    const baselineRanks: number[] = [];
    for (const [userId, saved] of byUser) {
      if (saved.length < MIN_FAVORITES) continue;
      const hidden = saved[saved.length - 1];
      const known = saved.slice(0, -1);
      const now = hidden.createdAt; // đứng tại thời điểm ngay trước khi người dùng lưu tin bị giấu

      const signals: ListingSignal[] = known.map((favorite) => ({ kind: 'SAVE', listingId: favorite.listingId, at: favorite.createdAt }));
      for (const row of interactions) {
        if (row.userId !== userId || row.createdAt > now || row.listingId === hidden.listingId) continue;
        signals.push({ kind: row.type as ListingSignal['kind'], listingId: row.listingId, at: row.createdAt });
      }
      const handled = new Set(known.map((favorite) => favorite.listingId));
      const pool = candidates.filter((candidate) => !handled.has(candidate.id) && candidate.posterId !== userId);
      const profile = buildProfile(signals, [], byId, now);

      const byEngine = pool
        .map((candidate) => ({ candidate, score: scoreListing(candidate, { profile, now }).score }))
        .sort((a, b) => b.score - a.score || a.candidate.id.localeCompare(b.candidate.id))
        .map((item) => item.candidate);
      const byDefault = [...pool].sort(
        (a, b) =>
          b.priorityLevel - a.priorityLevel ||
          Number(b.isVerified) - Number(a.isVerified) ||
          (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0) ||
          a.id.localeCompare(b.id),
      );
      engineRanks.push(rankOf(byEngine, hidden.listingId));
      baselineRanks.push(rankOf(byDefault, hidden.listingId));
    }

    console.log(`Tin đang hiển thị: ${candidates.length}. Người dùng đủ điều kiện (>= ${MIN_FAVORITES} tin đã lưu còn hiển thị): ${engineRanks.length}.`);
    console.log(`Xác suất trúng ngẫu nhiên: Hit@5 ≈ ${((5 / candidates.length) * 100).toFixed(1)}%, Hit@10 ≈ ${((10 / candidates.length) * 100).toFixed(1)}%.\n`);
    summarise('Xếp mặc định của sàn', baselineRanks);
    summarise('Gợi ý theo hành vi', engineRanks);
    const finite = engineRanks.filter(Number.isFinite).sort((a, b) => a - b);
    console.log(`\nThứ hạng trung vị của tin bị giấu (gợi ý theo hành vi): ${finite[Math.floor(finite.length / 2)] ?? 'không có'} / ${candidates.length}`);
    const baseFinite = baselineRanks.filter(Number.isFinite).sort((a, b) => a - b);
    console.log(`Thứ hạng trung vị của tin bị giấu (xếp mặc định):       ${baseFinite[Math.floor(baseFinite.length / 2)] ?? 'không có'} / ${candidates.length}`);

    simulate(candidates);
  } finally {
    await prisma.$disconnect();
  }
}

/** Bộ sinh số giả ngẫu nhiên có hạt giống cố định, để mỗi lần chạy cho cùng một kết quả. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/**
 * Mô phỏng có kiểm soát (DỮ LIỆU TỔNG HỢP, không phải hành vi của người dùng thật).
 *
 * Mỗi "người dùng giả lập" có một nhu cầu rõ ràng: một quận và một tầm giá. Họ xem một phần các phòng
 * đúng nhu cầu; một phòng đúng nhu cầu khác bị giấu đi. Thuật toán tốt phải đưa phòng bị giấu lên đầu
 * dù không hề được cho biết nhu cầu. Phép thử này đo khả năng suy ra sở thích từ hành vi; nó không
 * thay thế được số liệu từ người dùng thật.
 */
function simulate(candidates: ListingCandidate[]) {
  const random = seeded(20261125);
  const now = new Date('2026-11-25T00:00:00Z');
  const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const groups = new Map<string, ListingCandidate[]>();
  for (const candidate of candidates) {
    const key = `${candidate.province}|${candidate.district}`;
    groups.set(key, [...(groups.get(key) ?? []), candidate]);
  }

  const engineRanks: number[] = [];
  const baselineRanks: number[] = [];
  for (const [, members] of groups) {
    if (members.length < 4) continue;
    const sorted = [...members].sort((a, b) => a.rentalPrice - b.rentalPrice);
    // Hai nhu cầu cho mỗi quận: nhóm giá thấp và nhóm giá cao
    for (const band of [sorted.slice(0, Math.ceil(sorted.length / 2)), sorted.slice(Math.floor(sorted.length / 2))]) {
      if (band.length < 3) continue;
      const shuffled = [...band].sort(() => random() - 0.5);
      const hidden = shuffled[0];
      const seen = shuffled.slice(1, 4);
      const signals: ListingSignal[] = seen.map((listing, i) => ({
        kind: i === 0 ? 'SAVE' : 'VIEW',
        listingId: listing.id,
        at: new Date(now.getTime() - i * 24 * 60 * 60 * 1000),
      }));
      const handled = new Set(seen.map((listing) => listing.id));
      const pool = candidates.filter((candidate) => !handled.has(candidate.id));
      const profile = buildProfile(signals, [], byId, now);
      const byEngine = pool
        .map((candidate) => ({ candidate, score: scoreListing(candidate, { profile, now }).score }))
        .sort((a, b) => b.score - a.score || a.candidate.id.localeCompare(b.candidate.id))
        .map((item) => item.candidate);
      const byDefault = [...pool].sort(
        (a, b) =>
          b.priorityLevel - a.priorityLevel ||
          Number(b.isVerified) - Number(a.isVerified) ||
          (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0) ||
          a.id.localeCompare(b.id),
      );
      engineRanks.push(rankOf(byEngine, hidden.id));
      baselineRanks.push(rankOf(byDefault, hidden.id));
    }
  }

  console.log(`
--- Mô phỏng có kiểm soát (dữ liệu tổng hợp): ${engineRanks.length} người dùng giả lập, mỗi người xem 3 phòng ---`);
  summarise('Xếp mặc định của sàn', baselineRanks);
  summarise('Gợi ý theo hành vi', engineRanks);
}

void main();

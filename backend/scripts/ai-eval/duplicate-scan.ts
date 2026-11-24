/**
 * Quét các tin đang hoạt động để xem bộ phát hiện trùng lặp sẽ gắn cờ bao nhiêu tin (chỉ đọc).
 * Chạy: npx ts-node -r tsconfig-paths/register --transpile-only scripts/ai-eval/duplicate-scan.ts
 */
import { PrismaClient } from '@prisma/client';
import { DuplicateCandidate, findDuplicates } from '../../src/listings/duplicate/duplicate-detector';

async function main() {
  const prisma = new PrismaClient();
  const rows = await prisma.listing.findMany({
    where: { status: { in: ['PUBLISHED', 'PENDING'] } },
    select: {
      id: true, posterId: true, roomId: true, title: true, description: true, rentalPrice: true,
      images: { select: { imageUrl: true } },
      room: { select: { area: true, property: { select: { latitude: true, longitude: true } } } },
    },
  });
  const listings: DuplicateCandidate[] = rows.map((row) => ({
    id: row.id, posterId: row.posterId, roomId: row.roomId, title: row.title, description: row.description,
    rentalPrice: Number(row.rentalPrice), area: row.room.area,
    latitude: row.room.property.latitude, longitude: row.room.property.longitude,
    imageUrls: row.images.map((image) => image.imageUrl),
  }));
  const kinds: Record<string, number> = {};
  let flagged = 0;
  for (const listing of listings) {
    const matches = findDuplicates(listing, listings);
    if (matches.length === 0) continue;
    flagged += 1;
    kinds[matches[0].kind] = (kinds[matches[0].kind] ?? 0) + 1;
    if (flagged <= 8) console.log(`- "${listing.title}" ~ "${matches[0].title}" [${matches[0].kind}] ${matches[0].reasons.join(', ')}`);
  }
  console.log(`\n${flagged}/${listings.length} tin bị gắn cờ nghi trùng`, kinds);
  await prisma.$disconnect();
}
main();

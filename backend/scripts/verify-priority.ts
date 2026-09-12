import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const counts = await prisma.listing.groupBy({
    by: ['vipTier', 'isVerified'],
    where: { status: 'PUBLISHED' },
    _count: { id: true },
    orderBy: { vipTier: 'asc' },
  });

  console.log('=== DISTRIBUTION IN DATABASE (PUBLISHED) ===');
  for (const c of counts) {
    const verified = c.isVerified ? 'VERIFIED  ' : 'UNVERIFIED';
    console.log(`Tier: ${c.vipTier.padEnd(12, ' ')} | ${verified} : ${c._count.id} listings`);
  }

  // Check top 25 listings order
  const listings = await prisma.listing.findMany({
    where: { status: 'PUBLISHED' },
    orderBy: [
      { priorityLevel: 'desc' },
      { isVerified: 'desc' },
      { publishedAt: 'desc' },
    ],
    take: 30,
    select: {
      vipTier: true,
      priorityLevel: true,
      isVerified: true,
      title: true,
    },
  });

  console.log('\n=== TOP 30 LISTINGS IN SYSTEM ===');
  listings.forEach((l, idx) => {
    const rank = String(idx + 1).padStart(2, ' ');
    const tier = l.vipTier.padEnd(12, ' ');
    const verified = l.isVerified ? '✅ VERIFIED  ' : '❌ UNVERIFIED';
    console.log(`#${rank} | ${tier} | P:${l.priorityLevel} | ${verified} | ${l.title.slice(0, 45)}...`);
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

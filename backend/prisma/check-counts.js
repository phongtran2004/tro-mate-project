const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

async function main() {
  // Count all favorites
  const totalFavs = await p.favorite.count();
  console.log('Total favorites in DB:', totalFavs);

  // Count per user
  const perUser = await p.favorite.groupBy({
    by: ['userId'],
    _count: true,
    orderBy: { _count: { userId: 'desc' } },
    take: 5,
  });
  
  for (const u of perUser) {
    const user = await p.user.findUnique({
      where: { id: u.userId },
      select: { fullName: true, email: true },
    });
    console.log(`  ${user.fullName} (${user.email}): ${u._count} favorites`);
  }
  
  await p.$disconnect();
}
main();

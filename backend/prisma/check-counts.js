const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

async function main() {
  const total = await p.listing.count({ where: { status: 'PUBLISHED' } });
  const allStatuses = await p.listing.groupBy({
    by: ['status'],
    _count: true,
  });
  
  console.log('Total PUBLISHED:', total);
  console.log('All statuses:', JSON.stringify(allStatuses, null, 2));
  
  // Price distribution
  const listings = await p.listing.findMany({
    where: { status: 'PUBLISHED' },
    select: { rentalPrice: true },
  });
  
  const ranges = { 'duoi_2m': 0, '2m-3m': 0, '3m-5m': 0, '5m-7m': 0, 'tren_7m': 0 };
  for (const l of listings) {
    const price = Number(l.rentalPrice);
    if (price < 2000000) ranges['duoi_2m']++;
    else if (price < 3000000) ranges['2m-3m']++;
    else if (price < 5000000) ranges['3m-5m']++;
    else if (price < 7000000) ranges['5m-7m']++;
    else ranges['tren_7m']++;
  }
  console.log('Price distribution:', ranges);
  
  await p.$disconnect();
}
main();

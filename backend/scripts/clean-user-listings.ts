import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const email = 'trandiphong004@gmail.com';
  console.log(`🔍 Checking user ${email}...`);

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      listings: {
        include: {
          images: true,
          packagePurchases: true,
        },
      },
      properties: {
        include: {
          rooms: true,
        },
      },
    },
  });

  if (!user) {
    console.log(`❌ User ${email} not found in database.`);
    return;
  }

  console.log(`👤 Found user: ${user.fullName} (${user.id})`);
  console.log(`📋 Total listings found: ${user.listings.length}`);
  console.log(`🏠 Total properties found: ${user.properties.length}`);

  for (const listing of user.listings) {
    console.log(`  - Listing [${listing.id}]: "${listing.title}" (Status: ${listing.status})`);
  }

  if (user.listings.length > 0) {
    const listingIds = user.listings.map((l) => l.id);

    // 1. Delete package purchases
    const deletedPurchases = await prisma.listingPackagePurchase.deleteMany({
      where: { listingId: { in: listingIds } },
    });
    console.log(`🗑️ Deleted ${deletedPurchases.count} package purchases.`);

    // 2. Delete favorites
    const deletedFavorites = await prisma.favorite.deleteMany({
      where: { listingId: { in: listingIds } },
    });
    console.log(`🗑️ Deleted ${deletedFavorites.count} favorites.`);

    // 3. Delete leads / appointments
    const deletedLeads = await prisma.lead.deleteMany({
      where: { listingId: { in: listingIds } },
    });
    console.log(`🗑️ Deleted ${deletedLeads.count} leads.`);

    // 4. Delete images
    const deletedImages = await prisma.listingImage.deleteMany({
      where: { listingId: { in: listingIds } },
    });
    console.log(`🗑️ Deleted ${deletedImages.count} listing images.`);

    // 5. Delete listings
    const deletedListings = await prisma.listing.deleteMany({
      where: { id: { in: listingIds } },
    });
    console.log(`✅ Successfully deleted ${deletedListings.count} listings for ${email}!`);
  }

  // Clean up demo properties and rooms if any exist with 0 listings
  if (user.properties.length > 0) {
    for (const prop of user.properties) {
      const deletedRooms = await prisma.room.deleteMany({
        where: { propertyId: prop.id },
      });
      console.log(`🗑️ Deleted ${deletedRooms.count} rooms for property "${prop.name}".`);
      await prisma.property.delete({
        where: { id: prop.id },
      });
      console.log(`🗑️ Deleted property "${prop.name}".`);
    }
  }

  console.log(`✨ All listings and demo properties for ${email} are completely clean.`);
}

main()
  .catch((e) => {
    console.error('Error cleaning user listings:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

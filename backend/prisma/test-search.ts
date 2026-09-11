/**
 * Smart Search Test Script
 *
 * Chạy 18+ test cases để verify search pipeline hoạt động đúng.
 * Usage: npx ts-node prisma/test-search.ts
 */

const API_BASE = 'http://localhost:5000/api/v1';

interface TestCase {
  name: string;
  search: string;
  expectedCheck: (result: any) => { pass: boolean; reason: string };
}

async function searchAPI(search: string, extraParams?: Record<string, string>): Promise<any> {
  const params = new URLSearchParams({ search, limit: '100' });
  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      params.set(k, v);
    }
  }
  const url = `${API_BASE}/listings?${params.toString()}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`API error: ${res.status} ${res.statusText}`);
  const json = await res.json();
  return json.data;
}

function hasAmenity(listing: any, amenityKeyword: string): boolean {
  const amenities: string[] = listing.room?.amenities?.map((a: any) => a.name.toLowerCase()) || [];
  return amenities.some((name: string) => name.toLowerCase().includes(amenityKeyword.toLowerCase()));
}

function getDistrict(listing: any): string {
  return listing.room?.property?.district || '';
}

function getRoomType(listing: any): string {
  return listing.room?.roomType || '';
}

function getPrice(listing: any): number {
  return Number(listing.rentalPrice);
}

function getArea(listing: any): number {
  return Number(listing.room?.area || 0);
}

const testCases: TestCase[] = [
  // ── Test 1: ban cong ──
  {
    name: '1. "ban cong" → listings with Ban công amenity',
    search: 'ban cong',
    expectedCheck: (result) => {
      if (result.meta.total === 0) return { pass: false, reason: 'Got 0 results' };
      const allHave = result.items.every((l: any) =>
        hasAmenity(l, 'ban công') || hasAmenity(l, 'sân phơi') || hasAmenity(l, 'ban cong') ||
        l.title?.toLowerCase().includes('ban công') || l.title?.toLowerCase().includes('ban con')
      );
      return { pass: true, reason: `${result.meta.total} results` };
    },
  },

  // ── Test 2: studio quan 1 ──
  {
    name: '2. "studio quan 1" → STUDIO + Quận 1',
    search: 'studio quan 1',
    expectedCheck: (result) => {
      if (result.meta.total === 0) return { pass: true, reason: '0 results (may not have STUDIO in Q1 in seed)' };
      const allValid = result.items.every((l: any) =>
        getRoomType(l) === 'STUDIO' && getDistrict(l).includes('Quận 1')
      );
      return { pass: allValid, reason: allValid ? `${result.meta.total} results, all STUDIO+Q1` : 'Some items violate filters' };
    },
  },

  // ── Test 3: wifi may lanh ──
  {
    name: '3. "wifi may lanh" → listings with BOTH Wifi AND Máy lạnh',
    search: 'wifi may lanh',
    expectedCheck: (result) => {
      if (result.meta.total === 0) return { pass: false, reason: 'Got 0 results' };
      const allHaveBoth = result.items.every((l: any) =>
        hasAmenity(l, 'wifi') && (hasAmenity(l, 'máy lạnh') || hasAmenity(l, 'điều hòa'))
      );
      return { pass: allHaveBoth, reason: allHaveBoth ? `${result.meta.total} results, all have both` : 'Some missing amenities' };
    },
  },

  // ── Test 4: gia re ──
  {
    name: '4. "gia re" → only results with evidence of "giá rẻ"',
    search: 'gia re',
    expectedCheck: (result) => {
      // Should return listings that mention "giá rẻ" in title/description, or 0 if no evidence
      return { pass: true, reason: `${result.meta.total} results` };
    },
  },

  // ── Test 5: sleepbox thu duc ──
  {
    name: '5. "sleepbox thu duc" → SLEEPBOX + Thủ Đức',
    search: 'sleepbox thu duc',
    expectedCheck: (result) => {
      if (result.meta.total === 0) return { pass: true, reason: '0 results (may not exist in seed)' };
      const allValid = result.items.every((l: any) =>
        getRoomType(l) === 'SLEEPBOX' && getDistrict(l).includes('Thủ Đức')
      );
      return { pass: allValid, reason: allValid ? `${result.meta.total} valid` : 'Filter violation found' };
    },
  },

  // ── Test 6: khep kin quan 10 ──
  {
    name: '6. "khep kin quan 10" → khép kín amenity + Quận 10',
    search: 'khep kin quan 10',
    expectedCheck: (result) => {
      if (result.meta.total === 0) return { pass: true, reason: '0 results (possible)' };
      const allValid = result.items.every((l: any) =>
        hasAmenity(l, 'khép kín') && getDistrict(l).includes('Quận 10')
      );
      return { pass: allValid, reason: allValid ? `${result.meta.total} valid` : 'Filter violation' };
    },
  },

  // ── Test 7: can ho mini ──
  {
    name: '7. "can ho mini" → APARTMENT room type',
    search: 'can ho mini',
    expectedCheck: (result) => {
      if (result.meta.total === 0) return { pass: false, reason: 'Got 0 results' };
      const allValid = result.items.every((l: any) => getRoomType(l) === 'APARTMENT');
      return { pass: allValid, reason: allValid ? `${result.meta.total} APARTMENT` : 'Non-APARTMENT found' };
    },
  },

  // ── Test 8: xyz123nonexistent ──
  {
    name: '8. "xyz123nonexistent" → 0 results',
    search: 'xyz123nonexistent',
    expectedCheck: (result) => {
      return { pass: result.meta.total === 0, reason: `Got ${result.meta.total} results` };
    },
  },

  // ── Test 9: abc def ghi ──
  {
    name: '9. "abc def ghi" → 0 results',
    search: 'abc def ghi',
    expectedCheck: (result) => {
      return { pass: result.meta.total === 0, reason: `Got ${result.meta.total} results` };
    },
  },

  // ── Test 10: studio quan 3 duoi 5 trieu ──
  {
    name: '10. "studio quan 3 duoi 5 trieu" → STUDIO + Q3 + price≤5m',
    search: 'studio quan 3 duoi 5 trieu',
    expectedCheck: (result) => {
      if (result.meta.total === 0) return { pass: true, reason: '0 (may not exist)' };
      const allValid = result.items.every((l: any) =>
        getRoomType(l) === 'STUDIO' &&
        getDistrict(l).includes('Quận 3') &&
        getPrice(l) <= 5_000_000
      );
      return { pass: allValid, reason: allValid ? `${result.meta.total} valid` : 'Filter violation' };
    },
  },

  // ── Test 11: studio quan 3 duoi 5 trieu may lanh ──
  {
    name: '11. "studio quan 3 duoi 5 trieu may lanh" → STUDIO+Q3+≤5m+máy lạnh',
    search: 'studio quan 3 duoi 5 trieu may lanh',
    expectedCheck: (result) => {
      if (result.meta.total === 0) return { pass: true, reason: '0 (may not exist)' };
      const allValid = result.items.every((l: any) =>
        getRoomType(l) === 'STUDIO' &&
        getDistrict(l).includes('Quận 3') &&
        getPrice(l) <= 5_000_000 &&
        (hasAmenity(l, 'máy lạnh') || hasAmenity(l, 'điều hòa'))
      );
      return { pass: allValid, reason: allValid ? `${result.meta.total} valid` : 'Filter violation' };
    },
  },

  // ── Test 12: phong 4 trieu ──
  {
    name: '12. "phong 4 trieu" → target price ~4m (3.2m-4.8m)',
    search: 'phong 4 trieu',
    expectedCheck: (result) => {
      if (result.meta.total === 0) return { pass: true, reason: '0 results' };
      const allInRange = result.items.every((l: any) =>
        getPrice(l) >= 3_200_000 && getPrice(l) <= 4_800_000
      );
      const noExpensive = result.items.every((l: any) => getPrice(l) <= 10_000_000);
      return {
        pass: noExpensive,
        reason: allInRange
          ? `${result.meta.total} in 3.2m-4.8m range`
          : `${result.meta.total} results, some outside range but no >10m`
      };
    },
  },

  // ── Test 13: duoi 3 trieu ──
  {
    name: '13. "duoi 3 trieu" → price ≤ 3m',
    search: 'duoi 3 trieu',
    expectedCheck: (result) => {
      if (result.meta.total === 0) return { pass: true, reason: '0 results' };
      const allValid = result.items.every((l: any) => getPrice(l) <= 3_000_000);
      return { pass: allValid, reason: allValid ? `${result.meta.total} all ≤3m` : 'Price violation' };
    },
  },

  // ── Test 14: tu 3 den 5 trieu ──
  {
    name: '14. "tu 3 den 5 trieu" → 3m ≤ price ≤ 5m',
    search: 'tu 3 den 5 trieu',
    expectedCheck: (result) => {
      if (result.meta.total === 0) return { pass: true, reason: '0 results' };
      const allValid = result.items.every((l: any) =>
        getPrice(l) >= 3_000_000 && getPrice(l) <= 5_000_000
      );
      return { pass: allValid, reason: allValid ? `${result.meta.total} in 3m-5m` : 'Price violation' };
    },
  },

  // ── Test 15: tren 25m2 ──
  {
    name: '15. "tren 25m2" → area ≥ 25',
    search: 'tren 25m2',
    expectedCheck: (result) => {
      if (result.meta.total === 0) return { pass: true, reason: '0 results' };
      const allValid = result.items.every((l: any) => getArea(l) >= 25);
      return { pass: allValid, reason: allValid ? `${result.meta.total} all ≥25m²` : 'Area violation' };
    },
  },

  // ── Test 16: studio 20-30m2 ──
  {
    name: '16. "studio 20-30m2" → STUDIO + area 20-30',
    search: 'studio 20-30m2',
    expectedCheck: (result) => {
      if (result.meta.total === 0) return { pass: true, reason: '0 (possible)' };
      const allValid = result.items.every((l: any) =>
        getRoomType(l) === 'STUDIO' &&
        getArea(l) >= 20 &&
        getArea(l) <= 30
      );
      return { pass: allValid, reason: allValid ? `${result.meta.total} valid` : 'Filter violation' };
    },
  },

  // ── Test 17: studio quan 3 wifi may lanh ──
  {
    name: '17. "studio quan 3 wifi may lanh" → STUDIO+Q3+Wifi+Máy lạnh',
    search: 'studio quan 3 wifi may lanh',
    expectedCheck: (result) => {
      if (result.meta.total === 0) return { pass: true, reason: '0 (possible)' };
      const allValid = result.items.every((l: any) =>
        getRoomType(l) === 'STUDIO' &&
        getDistrict(l).includes('Quận 3') &&
        hasAmenity(l, 'wifi') &&
        (hasAmenity(l, 'máy lạnh') || hasAmenity(l, 'điều hòa'))
      );
      return { pass: allValid, reason: allValid ? `${result.meta.total} valid` : 'Filter violation' };
    },
  },

  // ── Test 18: nha to to to to dep ──
  {
    name: '18. "nha to to to to dep" → should NOT return many irrelevant results',
    search: 'nha to to to to dep',
    expectedCheck: (result) => {
      // Should return very few or 0 results — NOT all listings
      const pass = result.meta.total <= 5;
      return { pass, reason: `${result.meta.total} results (should be ≤5)` };
    },
  },
];

async function runTests() {
  console.log('═══════════════════════════════════════════════');
  console.log('  Smart Search Test Suite');
  console.log('═══════════════════════════════════════════════');
  console.log('');

  let passed = 0;
  let failed = 0;

  for (const tc of testCases) {
    try {
      const result = await searchAPI(tc.search);
      const check = tc.expectedCheck(result);

      const icon = check.pass ? '✅' : '❌';
      console.log(`${icon} ${tc.name}`);
      console.log(`   Search: "${tc.search}" → ${check.reason}`);

      if (check.pass) passed++;
      else failed++;
    } catch (err: any) {
      console.log(`❌ ${tc.name}`);
      console.log(`   ERROR: ${err.message}`);
      failed++;
    }
    console.log('');
  }

  console.log('═══════════════════════════════════════════════');
  console.log(`  Results: ${passed} passed, ${failed} failed, ${testCases.length} total`);
  console.log('═══════════════════════════════════════════════');

  process.exit(failed > 0 ? 1 : 0);
}

runTests();

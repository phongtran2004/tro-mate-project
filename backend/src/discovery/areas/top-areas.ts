import { ListingCandidate } from '../../ai/copilot/listing-matcher';

/** Một tỉnh thành trên trang chủ: số tin đang hiển thị thật và ảnh của một tin thật ở đó. */
export interface TopArea {
  province: string;
  /** Số tin đang hiển thị công khai tại tỉnh thành này. */
  count: number;
  /** Giá thuê thấp nhất trong các tin đó. */
  minPrice: number;
  /** Ảnh bìa của một tin ở chính tỉnh thành này, hoặc null nếu không tin nào có ảnh. */
  imageUrl: string | null;
}

/**
 * Các tỉnh thành có nhiều tin đang hiển thị nhất. Con số và ảnh đều lấy từ tin thật, nên trang chủ không
 * thể hiển thị số tin không có thật hay một tấm ảnh không liên quan tới phòng trọ.
 */
export function topAreas(candidates: ListingCandidate[], limit: number): TopArea[] {
  const groups = new Map<string, ListingCandidate[]>();
  for (const candidate of candidates) {
    const group = groups.get(candidate.province);
    if (group) group.push(candidate);
    else groups.set(candidate.province, [candidate]);
  }
  const ranked = [...groups.entries()]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'vi'))
    .slice(0, Math.max(0, limit));

  const usedImages = new Set<string>();
  return ranked.map(([province, listings]) => {
    // Ảnh của tin nổi bật nhất; tránh lặp lại ảnh đã dùng cho tỉnh thành đứng trước
    const withImage = listings
      .filter((listing) => listing.imageUrl)
      .sort((a, b) => b.priorityLevel - a.priorityLevel || Number(b.isVerified) - Number(a.isVerified) || a.id.localeCompare(b.id));
    const chosen = withImage.find((listing) => !usedImages.has(listing.imageUrl!)) ?? withImage[0];
    if (chosen?.imageUrl) usedImages.add(chosen.imageUrl);
    return {
      province,
      count: listings.length,
      minPrice: Math.min(...listings.map((listing) => listing.rentalPrice)),
      imageUrl: chosen?.imageUrl ?? null,
    };
  });
}

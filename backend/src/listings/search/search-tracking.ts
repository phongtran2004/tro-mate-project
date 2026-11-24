import { TrackedSearch } from '../../discovery/tracking/behavior-tracking.service';
import { ListingQueryDto } from '../dto/listing.dto';
import { PRICE_TARGET_TOLERANCE } from './search-constants';
import { ParsedSearchQuery } from './search.types';

/** Trang kết quả lớn hơn mức này là tải dữ liệu nền (bản đồ, trang chủ), không phải một lượt tìm. */
const MAX_SEARCH_PAGE_SIZE = 100;

/**
 * Chuyển một lượt gọi tìm kiếm thành bản ghi hành vi.
 *
 * Trả về `undefined` khi lượt gọi không thể hiện ý định tìm kiếm của người dùng: chuyển trang, tải
 * danh sách nền, hoặc không có bộ lọc nào. Bộ lọc người dùng chọn trên giao diện được ưu tiên hơn
 * phần hệ thống tự hiểu từ từ khóa, giống hệt cách tìm kiếm áp dụng chúng.
 */
export function toTrackedSearch(
  query: ListingQueryDto,
  parsed?: ParsedSearchQuery,
): TrackedSearch | undefined {
  if (query.page > 1 || query.limit > MAX_SEARCH_PAGE_SIZE) return undefined;

  const rawQuery = query.search?.trim() || undefined;
  let minPrice = query.minPrice ?? parsed?.minPrice;
  let maxPrice = query.maxPrice ?? parsed?.maxPrice;
  if (minPrice === undefined && maxPrice === undefined && parsed?.targetPrice !== undefined) {
    minPrice = Math.round(parsed.targetPrice * (1 - PRICE_TARGET_TOLERANCE));
    maxPrice = Math.round(parsed.targetPrice * (1 + PRICE_TARGET_TOLERANCE));
  }

  const criteria = {
    minPrice,
    maxPrice,
    province: query.province || parsed?.province,
    district: query.district || parsed?.district,
    minArea: query.minArea ?? parsed?.minArea,
    maxArea: parsed?.maxArea,
    roomType: query.roomType || parsed?.roomType,
    amenityIds: query.amenityIds?.length ? query.amenityIds : undefined,
  };
  const hasCriteria = Object.values(criteria).some((value) => value !== undefined);
  if (!rawQuery && !hasCriteria) return undefined;

  return {
    rawQuery,
    searchType: rawQuery ? 'KEYWORD' : 'FILTER',
    criteria: hasCriteria ? criteria : undefined,
  };
}

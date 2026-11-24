import { RentalType, RoomType } from '@prisma/client';
import { ParsedSearchQuery } from './search.types';

/**
 * Diễn giải lại cho người dùng cách hệ thống hiểu câu tìm kiếm tự do của họ, dưới dạng các "chip".
 *
 * Ô tìm kiếm cho phép gõ câu tự nhiên ("phòng trọ gò vấp dưới 3 triệu có máy lạnh"). Bộ phân tích tách
 * câu đó thành điều kiện lọc; nếu không cho người dùng thấy các điều kiện ấy thì khi kết quả lệch họ
 * không biết hệ thống đã hiểu sai ở đâu. Chỉ những điều kiện THỰC SỰ được áp dụng mới thành chip: điều
 * kiện đã bị bộ lọc trên giao diện ghi đè thì không hiển thị.
 */

export type InterpretationKind = 'LOCATION' | 'PRICE' | 'AREA' | 'ROOM_TYPE' | 'AMENITY' | 'KEYWORD';

export interface InterpretationChip {
  kind: InterpretationKind;
  label: string;
}

export interface SearchInterpretation {
  chips: InterpretationChip[];
  /**
   * true khi không tin nào thỏa các điều kiện đã tách, và kết quả là các tin có tiêu đề khớp nguyên văn
   * câu tìm. Khi đó các chip không mô tả kết quả đang hiển thị.
   */
  matchedByTitle: boolean;
}

/** Các bộ lọc người dùng đã chọn trên giao diện; chúng được ưu tiên hơn điều kiện tách từ câu tìm. */
export interface ExplicitFilters {
  province?: string;
  district?: string;
  roomType?: RoomType;
  rentalType?: RentalType;
  minPrice?: number;
  maxPrice?: number;
  minArea?: number;
}

const ROOM_TYPE_LABEL: Record<RoomType, string> = {
  HOUSE: 'Phòng trọ',
  STUDIO: 'Studio',
  APARTMENT: 'Căn hộ',
  DORMITORY: 'Ký túc xá',
  SLEEPBOX: 'Sleepbox',
  OTHER: 'Loại phòng khác',
};

export function formatMoney(amount: number): string {
  if (amount >= 1_000_000) {
    const millions = Math.round((amount / 1_000_000) * 10) / 10;
    return `${String(millions).replace('.', ',')} triệu`;
  }
  return `${Math.round(amount / 1000)} nghìn`;
}

function priceChip(parsed: ParsedSearchQuery, explicit: ExplicitFilters): string | undefined {
  const min = explicit.minPrice === undefined ? parsed.minPrice : undefined;
  const max = explicit.maxPrice === undefined ? parsed.maxPrice : undefined;
  if (min !== undefined && max !== undefined) return `${formatMoney(min)} - ${formatMoney(max)}`;
  if (max !== undefined) return `Dưới ${formatMoney(max)}`;
  if (min !== undefined) return `Trên ${formatMoney(min)}`;
  // Mức giá mục tiêu chỉ được dùng khi cả câu tìm lẫn giao diện đều không nêu khoảng giá
  const noRange =
    parsed.minPrice === undefined && parsed.maxPrice === undefined &&
    explicit.minPrice === undefined && explicit.maxPrice === undefined;
  if (parsed.targetPrice !== undefined && noRange) return `Khoảng ${formatMoney(parsed.targetPrice)}`;
  return undefined;
}

function areaChip(parsed: ParsedSearchQuery, explicit: ExplicitFilters): string | undefined {
  const min = explicit.minArea === undefined ? parsed.minArea : undefined;
  const max = parsed.maxArea;
  if (min !== undefined && max !== undefined) return min === max ? `${min} m²` : `${min} - ${max} m²`;
  if (min !== undefined) return `Từ ${min} m²`;
  if (max !== undefined) return `Dưới ${max} m²`;
  return undefined;
}

export function describeSearch(
  parsed: ParsedSearchQuery | undefined,
  explicit: ExplicitFilters,
  matchedByTitle = false,
): SearchInterpretation | undefined {
  if (!parsed?.rawQuery) return undefined;
  const chips: InterpretationChip[] = [];

  if (parsed.roomType && !explicit.roomType) {
    chips.push({ kind: 'ROOM_TYPE', label: ROOM_TYPE_LABEL[parsed.roomType] ?? parsed.roomType });
  }
  if (parsed.rentalType === RentalType.SHARED && !explicit.rentalType) {
    chips.push({ kind: 'ROOM_TYPE', label: 'Ở ghép' });
  }

  const district = explicit.district ? undefined : parsed.district;
  const province = explicit.province ? undefined : parsed.province;
  if (district || province) {
    chips.push({ kind: 'LOCATION', label: [district, province].filter(Boolean).join(', ') });
  }

  const price = priceChip(parsed, explicit);
  if (price) chips.push({ kind: 'PRICE', label: price });
  const area = areaChip(parsed, explicit);
  if (area) chips.push({ kind: 'AREA', label: area });

  for (const amenity of parsed.amenities ?? []) chips.push({ kind: 'AMENITY', label: amenity });

  // Chỉ nêu phần chữ còn lại khi đã tách được ít nhất một điều kiện; nếu không, cả câu là từ khóa
  // thường và không có gì để diễn giải.
  if (chips.length > 0 && parsed.remainingText) {
    chips.push({ kind: 'KEYWORD', label: `Từ khóa "${parsed.remainingText}"` });
  }

  if (chips.length === 0) return undefined;
  return { chips, matchedByTitle };
}

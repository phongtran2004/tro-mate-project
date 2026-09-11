import { RoomType, RentalType } from '@prisma/client';

/**
 * ParsedSearchQuery — Contract chung cho Rule-based parser và Gemini parser tương lai.
 *
 * Pipeline:
 *   User keyword → Parser → ParsedSearchQuery → SearchService (hard filter + text search + ranking)
 *
 * Khi thay Rule-based bằng Gemini, chỉ cần swap parser mà search pipeline phía sau
 * không cần thay đổi vì cùng trả về interface này.
 */
export interface ParsedSearchQuery {
  /** Chuỗi gốc user nhập */
  rawQuery: string;

  /** Chuỗi đã normalize (lowercase, unaccent, trim) */
  normalizedQuery: string;

  // ── Location ──
  province?: string;
  district?: string;

  // ── Price ──
  /** Hard min price (e.g. "trên 3 triệu") */
  minPrice?: number;
  /** Hard max price (e.g. "dưới 5 triệu") */
  maxPrice?: number;
  /** Target price — sẽ dùng tolerance range (e.g. "4 triệu") */
  targetPrice?: number;

  // ── Area ──
  minArea?: number;
  maxArea?: number;

  // ── Room type / Rental type ──
  roomType?: RoomType;
  rentalType?: RentalType;

  // ── Amenities ──
  /** Amenity names (Vietnamese, matching DB names) */
  amenities?: string[];

  // ── Remaining text ──
  /** Tokens còn lại sau khi extract structured fields */
  remainingTerms?: string[];
  /** Chuỗi text còn lại để text search */
  remainingText?: string;
}

/**
 * Interface cho query parser — cả Rule-based và Gemini parser đều implement interface này.
 */
export interface IQueryParser {
  parse(keyword: string): ParsedSearchQuery;
}

import { Injectable, Logger } from '@nestjs/common';
import { ParsedSearchQuery, IQueryParser } from './search.types';
import { normalizeQuery } from './search-normalizer';
import {
  ROOM_TYPE_SYNONYMS,
  AMENITY_SYNONYMS,
  DISTRICT_SYNONYMS,
  PROVINCE_SYNONYMS,
  STOP_WORDS,
} from './search-constants';

/**
 * Rule-based Query Parser
 *
 * Parse user keyword string → structured ParsedSearchQuery.
 *
 * Thiết kế để sau này có thể thay thế bằng GeminiQueryParser
 * mà search pipeline phía sau không cần thay đổi.
 *
 * Pipeline:
 *   1. Normalize query (lowercase, unaccent, trim)
 *   2. Extract room type
 *   3. Extract price conditions
 *   4. Extract area conditions
 *   5. Extract location (district, province)
 *   6. Extract amenities
 *   7. Remove stop words
 *   8. Remaining text → text search
 */
@Injectable()
export class QueryParserService implements IQueryParser {
  private readonly logger = new Logger(QueryParserService.name);

  parse(keyword: string): ParsedSearchQuery {
    const rawQuery = keyword.trim();
    if (!rawQuery) {
      return { rawQuery: '', normalizedQuery: '', remainingTerms: [], remainingText: '' };
    }

    const normalizedQuery = normalizeQuery(rawQuery);
    let workingText = normalizedQuery;

    // ── 1. Extract Room Type (multi-word patterns first) ──
    const roomTypeResult = this.extractRoomType(workingText);
    let roomType = roomTypeResult.roomType;
    let rentalType = roomTypeResult.rentalType;
    if (roomTypeResult.matched) {
      workingText = this.removePattern(workingText, roomTypeResult.matched);
    }

    // ── 2. Extract Price ──
    const priceResult = this.extractPrice(workingText);
    if (priceResult.consumedText) {
      workingText = this.removePattern(workingText, priceResult.consumedText);
    }

    // ── 3. Extract Area ──
    const areaResult = this.extractArea(workingText);
    if (areaResult.consumedText) {
      workingText = this.removePattern(workingText, areaResult.consumedText);
    }

    // ── 4. Extract Location (district → province) ──
    const locationResult = this.extractLocation(workingText);
    if (locationResult.districtConsumed) {
      workingText = this.removePattern(workingText, locationResult.districtConsumed);
    }
    if (locationResult.provinceConsumed) {
      workingText = this.removePattern(workingText, locationResult.provinceConsumed);
    }

    // ── 5. Extract Amenities ──
    const amenityResult = this.extractAmenities(workingText);
    if (amenityResult.consumedTexts.length > 0) {
      for (const consumed of amenityResult.consumedTexts) {
        workingText = this.removePattern(workingText, consumed);
      }
    }

    // ── 6. Remove stop words from remaining text ──
    const remainingTerms = this.removeStopWords(workingText);
    const remainingText = remainingTerms.join(' ').trim() || undefined;

    const result: ParsedSearchQuery = {
      rawQuery,
      normalizedQuery,
      province: locationResult.province,
      district: locationResult.district,
      minPrice: priceResult.minPrice,
      maxPrice: priceResult.maxPrice,
      targetPrice: priceResult.targetPrice,
      minArea: areaResult.minArea,
      maxArea: areaResult.maxArea,
      roomType,
      rentalType,
      amenities: amenityResult.amenities.length > 0 ? amenityResult.amenities : undefined,
      remainingTerms: remainingTerms.length > 0 ? remainingTerms : undefined,
      remainingText,
    };

    this.logger.debug(`Parsed query: ${JSON.stringify(result, null, 2)}`);
    return result;
  }

  // ═══════════════════════════════════════════════════
  //  ROOM TYPE EXTRACTION
  // ═══════════════════════════════════════════════════

  private extractRoomType(text: string): {
    roomType?: import('@prisma/client').RoomType;
    rentalType?: import('@prisma/client').RentalType;
    matched?: string;
  } {
    // Sort by pattern length descending → longer/more specific patterns match first
    const allPatterns = ROOM_TYPE_SYNONYMS.flatMap((entry) =>
      entry.patterns.map((pattern) => ({
        pattern,
        roomType: entry.roomType,
        rentalType: entry.rentalType,
      })),
    );
    allPatterns.sort((a, b) => b.pattern.length - a.pattern.length);

    for (const { pattern, roomType, rentalType } of allPatterns) {
      // Word-boundary match to avoid partial matches
      const regex = new RegExp(`(^|\\s)${this.escapeRegex(pattern)}($|\\s)`, 'i');
      if (regex.test(text)) {
        return { roomType, rentalType, matched: pattern };
      }
    }
    return {};
  }

  // ═══════════════════════════════════════════════════
  //  PRICE EXTRACTION
  // ═══════════════════════════════════════════════════

  private extractPrice(text: string): {
    minPrice?: number;
    maxPrice?: number;
    targetPrice?: number;
    consumedText?: string;
  } {
    let minPrice: number | undefined;
    let maxPrice: number | undefined;
    let targetPrice: number | undefined;
    let consumedText: string | undefined;

    // ── Pattern 1: Range "tu X den Y trieu" or "X-Y trieu" or "X den Y tr" ──
    // Matches: "tu 3 den 5 trieu", "3-5 trieu", "3 den 5 tr", "tu 3tr den 5tr"
    const rangePattern = /(?:tu\s+)?(\d+(?:[.,]\d+)?)\s*(?:tr(?:ieu)?|trieu)?\s*(?:den|-)\s*(\d+(?:[.,]\d+)?)\s*(?:tr(?:ieu)?|trieu)/i;
    const rangeMatch = text.match(rangePattern);
    if (rangeMatch) {
      minPrice = this.parseNumber(rangeMatch[1]) * 1_000_000;
      maxPrice = this.parseNumber(rangeMatch[2]) * 1_000_000;
      consumedText = rangeMatch[0];
      return { minPrice, maxPrice, consumedText };
    }

    // ── Pattern 2: "duoi X trieu" / "khong qua X tr" ──
    const belowPattern = /(?:duoi|khong qua|toi da|be hon|max)\s+(\d+(?:[.,]\d+)?)\s*(?:tr(?:ieu)?|trieu)(?:\s*\/?\s*thang)?/i;
    const belowMatch = text.match(belowPattern);
    if (belowMatch) {
      maxPrice = this.parseNumber(belowMatch[1]) * 1_000_000;
      consumedText = belowMatch[0];
      return { maxPrice, consumedText };
    }

    // ── Pattern 3: "tren X trieu" / "tu X trieu" (without "den") ──
    const abovePattern = /(?:tren|it nhat|toi thieu|min|hon)\s+(\d+(?:[.,]\d+)?)\s*(?:tr(?:ieu)?|trieu)(?:\s*\/?\s*thang)?/i;
    const aboveMatch = text.match(abovePattern);
    if (aboveMatch) {
      minPrice = this.parseNumber(aboveMatch[1]) * 1_000_000;
      consumedText = aboveMatch[0];
      return { minPrice, consumedText };
    }

    // ── Pattern 4: "Xtr5" → X.5 triệu (e.g. "4tr5" → 4.5 triệu) ──
    const compactPattern = /(\d+)\s*tr\s*(\d)\b/i;
    const compactMatch = text.match(compactPattern);
    if (compactMatch) {
      const major = parseInt(compactMatch[1], 10);
      const minor = parseInt(compactMatch[2], 10);
      targetPrice = (major + minor / 10) * 1_000_000;
      consumedText = compactMatch[0];
      return { targetPrice, consumedText };
    }

    // ── Pattern 5: "X trieu ruoi" → X.5 triệu ──
    const halfPattern = /(\d+(?:[.,]\d+)?)\s*(?:tr(?:ieu)?|trieu)\s+ruoi/i;
    const halfMatch = text.match(halfPattern);
    if (halfMatch) {
      targetPrice = (this.parseNumber(halfMatch[1]) + 0.5) * 1_000_000;
      consumedText = halfMatch[0];
      return { targetPrice, consumedText };
    }

    // ── Pattern 6: Simple "X trieu" / "X tr" / "X.Y trieu" → target price ──
    const simplePattern = /(\d+(?:[.,]\d+)?)\s*(?:tr(?:ieu)?|trieu)(?:\s*\/?\s*thang)?/i;
    const simpleMatch = text.match(simplePattern);
    if (simpleMatch) {
      targetPrice = this.parseNumber(simpleMatch[1]) * 1_000_000;
      consumedText = simpleMatch[0];
      // Khi người dùng ghi rõ đơn vị thuê theo tháng ("5.3 triệu/tháng"),
      // đây là giá cụ thể chứ không phải khoảng giá ước lượng ±20%.
      if (/\/\s*thang\b/i.test(simpleMatch[0])) {
        return { minPrice: targetPrice, maxPrice: targetPrice, targetPrice, consumedText };
      }
      return { targetPrice, consumedText };
    }

    return {};
  }

  // ═══════════════════════════════════════════════════
  //  AREA EXTRACTION
  // ═══════════════════════════════════════════════════

  private extractArea(text: string): {
    minArea?: number;
    maxArea?: number;
    consumedText?: string;
  } {
    let minArea: number | undefined;
    let maxArea: number | undefined;
    let consumedText: string | undefined;

    // ── Pattern 1: Range "X-Ym2" or "X-Y m2" ──
    const rangePattern = /(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*m[²2]/i;
    const rangeMatch = text.match(rangePattern);
    if (rangeMatch) {
      minArea = parseFloat(rangeMatch[1]);
      maxArea = parseFloat(rangeMatch[2]);
      consumedText = rangeMatch[0];
      return { minArea, maxArea, consumedText };
    }

    // ── Pattern 2: "tren Xm2" ──
    const abovePattern = /(?:tren|hon|tu|it nhat)\s+(\d+(?:\.\d+)?)\s*m[²2]/i;
    const aboveMatch = text.match(abovePattern);
    if (aboveMatch) {
      minArea = parseFloat(aboveMatch[1]);
      consumedText = aboveMatch[0];
      return { minArea, consumedText };
    }

    // ── Pattern 3: "duoi Xm2" ──
    const belowPattern = /(?:duoi|khong qua|be hon|toi da)\s+(\d+(?:\.\d+)?)\s*m[²2]/i;
    const belowMatch = text.match(belowPattern);
    if (belowMatch) {
      maxArea = parseFloat(belowMatch[1]);
      consumedText = belowMatch[0];
      return { maxArea, consumedText };
    }

    // ── Pattern 4: Simple "Xm2" → target area (exact or soft match) ──
    const simplePattern = /(\d+(?:\.\d+)?)\s*m[²2]/i;
    const simpleMatch = text.match(simplePattern);
    if (simpleMatch) {
      // Treat as approximate target — use as both min and max with tolerance
      const area = parseFloat(simpleMatch[1]);
      minArea = Math.floor(area * 0.8);
      maxArea = Math.ceil(area * 1.2);
      consumedText = simpleMatch[0];
      return { minArea, maxArea, consumedText };
    }

    return {};
  }

  // ═══════════════════════════════════════════════════
  //  LOCATION EXTRACTION
  // ═══════════════════════════════════════════════════

  private extractLocation(text: string): {
    district?: string;
    province?: string;
    districtConsumed?: string;
    provinceConsumed?: string;
  } {
    let district: string | undefined;
    let province: string | undefined;
    let districtConsumed: string | undefined;
    let provinceConsumed: string | undefined;

    // Sort by pattern length descending to match longer patterns first
    const sortedDistricts = DISTRICT_SYNONYMS.flatMap((entry) =>
      entry.patterns.map((pattern) => ({
        pattern,
        dbName: entry.dbName,
        province: entry.province,
      })),
    );
    sortedDistricts.sort((a, b) => b.pattern.length - a.pattern.length);

    for (const { pattern, dbName, province: prov } of sortedDistricts) {
      const regex = new RegExp(`(^|\\s)${this.escapeRegex(pattern)}($|\\s)`, 'i');
      if (regex.test(text)) {
        district = dbName;
        province = prov;
        districtConsumed = pattern;
        break;
      }
    }

    // Also check explicit province mentions
    if (!province) {
      const sortedProvinces = PROVINCE_SYNONYMS.flatMap((entry) =>
        entry.patterns.map((pattern) => ({
          pattern,
          dbName: entry.dbName,
        })),
      );
      sortedProvinces.sort((a, b) => b.pattern.length - a.pattern.length);

      for (const { pattern, dbName } of sortedProvinces) {
        const regex = new RegExp(`(^|\\s)${this.escapeRegex(pattern)}($|\\s)`, 'i');
        if (regex.test(text)) {
          province = dbName;
          provinceConsumed = pattern;
          break;
        }
      }
    }

    return { district, province, districtConsumed, provinceConsumed };
  }

  // ═══════════════════════════════════════════════════
  //  AMENITY EXTRACTION
  // ═══════════════════════════════════════════════════

  private extractAmenities(text: string): {
    amenities: string[];
    consumedTexts: string[];
  } {
    const amenities: string[] = [];
    const consumedTexts: string[] = [];

    // Sort by pattern length descending — longer patterns match first
    // to avoid "may giat" matching before "may giat rieng"
    const allPatterns = AMENITY_SYNONYMS.flatMap((entry) =>
      entry.patterns.map((pattern) => ({
        pattern,
        dbName: entry.dbName,
      })),
    );
    allPatterns.sort((a, b) => b.pattern.length - a.pattern.length);

    let workingText = text;
    const matched = new Set<string>();

    for (const { pattern, dbName } of allPatterns) {
      if (matched.has(dbName)) continue; // Already matched this amenity

      const regex = new RegExp(`(^|\\s)${this.escapeRegex(pattern)}($|\\s)`, 'i');
      if (regex.test(workingText)) {
        amenities.push(dbName);
        consumedTexts.push(pattern);
        matched.add(dbName);
        // Remove matched pattern from working text to avoid double-matching
        workingText = this.removePattern(workingText, pattern);
      }
    }

    return { amenities, consumedTexts };
  }

  // ═══════════════════════════════════════════════════
  //  STOP WORD REMOVAL
  // ═══════════════════════════════════════════════════

  private removeStopWords(text: string): string[] {
    const tokens = text
      .split(/\s+/)
      .filter((t) => t.length > 0);

    return tokens.filter((token) => {
      // Keep tokens that are not stop words
      if (STOP_WORDS.has(token)) return false;
      // Skip standalone numbers (meaningless without unit context)
      if (/^\d+$/.test(token)) return false;
      return true;
    });
  }

  // ═══════════════════════════════════════════════════
  //  UTILITY METHODS
  // ═══════════════════════════════════════════════════

  /**
   * Remove a pattern from text, collapsing resulting double-spaces.
   */
  private removePattern(text: string, pattern: string): string {
    // Use word-boundary-aware replacement
    const escaped = this.escapeRegex(pattern);
    const regex = new RegExp(`(^|\\s)${escaped}($|\\s)`, 'gi');
    return text.replace(regex, '$1').replace(/\s+/g, ' ').trim();
  }

  /**
   * Escape regex special chars in a string.
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Parse a number string that may use comma or dot as decimal separator.
   * "4.5" → 4.5, "4,5" → 4.5, "4" → 4
   */
  private parseNumber(str: string): number {
    return parseFloat(str.replace(',', '.'));
  }
}

import { RoomCategory, VIPTier } from "./listing";

export interface FilterCriteria {
  keyword?: string;
  province?: string;
  district?: string;
  ward?: string;
  category?: RoomCategory | "ALL";
  minPrice?: number;
  maxPrice?: number;
  minArea?: number;
  maxArea?: number;
  amenities?: string[];
  isVerifiedOnly?: boolean;
  isDirectOwnerOnly?: boolean;
  vipTier?: VIPTier | "ALL";
  sortBy?: "NEWEST" | "PRICE_ASC" | "PRICE_DESC" | "AREA_ASC" | "AREA_DESC" | "MOST_VIEWED";
}

export interface PriceRangeOption {
  label: string;
  min?: number;
  max?: number;
}

export interface AreaRangeOption {
  label: string;
  min?: number;
  max?: number;
}

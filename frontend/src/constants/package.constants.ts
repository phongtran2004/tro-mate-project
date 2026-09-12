import { VIPTier } from "@/types/listing";

export interface TierMeta {
  tier: VIPTier;
  name: string;
  defaultDailyPrice: number;
  badgeColor: string;
  borderColor: string;
  bgColor: string;
  textColor: string;
  highlightText: string;
  description: string;
}

export const DURATION_DAY_PRESETS = [1, 3, 7, 15, 30, 60] as const;

export const DEFAULT_TIER_CONFIG: Record<VIPTier, TierMeta> = {
  VIP_DIAMOND: {
    tier: "VIP_DIAMOND",
    name: "VIP Kim Cương",
    defaultDailyPrice: 35000,
    badgeColor: "bg-red-600 text-white",
    borderColor: "border-[#e03c31]",
    bgColor: "bg-red-50",
    textColor: "text-[#e03c31]",
    highlightText: "35.000 đ/ngày",
    description: "Top 1 trang chủ & bản đồ (x30 tiếp cận)",
  },
  VIP_GOLD: {
    tier: "VIP_GOLD",
    name: "VIP Vàng",
    defaultDailyPrice: 15000,
    badgeColor: "bg-amber-500 text-white",
    borderColor: "border-amber-500",
    bgColor: "bg-amber-50",
    textColor: "text-amber-700",
    highlightText: "15.000 đ/ngày",
    description: "Ưu tiên trang danh mục (x15 tiếp cận)",
  },
  VIP_SILVER: {
    tier: "VIP_SILVER",
    name: "VIP Bạc",
    defaultDailyPrice: 5000,
    badgeColor: "bg-slate-700 text-white",
    borderColor: "border-slate-800",
    bgColor: "bg-slate-100",
    textColor: "text-slate-900",
    highlightText: "5.000 đ/ngày",
    description: "Nổi bật hơn tin thường (x5 tiếp cận)",
  },
  NORMAL: {
    tier: "NORMAL",
    name: "Tin Thường",
    defaultDailyPrice: 0,
    badgeColor: "bg-slate-500 text-white",
    borderColor: "border-slate-300",
    bgColor: "bg-white",
    textColor: "text-slate-700",
    highlightText: "0 đ/ngày",
    description: "Hiển thị tiêu chuẩn",
  },
};

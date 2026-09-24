import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format price in VND (e.g. 3.500.000 đ/tháng or 3,5 triệu/tháng)
 */
export function formatPrice(price: number, compact: boolean = true): string {
  if (!price || price <= 0) return "Thỏa thuận";
  
  if (compact) {
    if (price >= 1_000_000_000) {
      const billions = price / 1_000_000_000;
      return `${billions.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tỷ/tháng`;
    }
    if (price >= 1_000_000) {
      const millions = price / 1_000_000;
      return `${millions.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} triệu/tháng`;
    }
    if (price >= 1_000) {
      return `${(price / 1_000).toLocaleString("vi-VN")} nghìn/tháng`;
    }
  }
  
  return `${new Intl.NumberFormat("vi-VN").format(price)} đ/tháng`;
}

/**
 * Format currency without /tháng
 */
export function formatCurrency(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amount)} đ`;
}

/**
 * Format security deposit without /tháng suffix (e.g. 1 triệu, 3,5 triệu, or 500.000 đ)
 */
export function formatDeposit(deposit: number, compact: boolean = true): string {
  if (!deposit || deposit <= 0) return "Không yêu cầu cọc";

  if (compact) {
    if (deposit >= 1_000_000_000) {
      const billions = deposit / 1_000_000_000;
      return `${billions.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tỷ`;
    }
    if (deposit >= 1_000_000) {
      const millions = deposit / 1_000_000;
      return `${millions.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} triệu`;
    }
    if (deposit >= 1_000) {
      return `${(deposit / 1_000).toLocaleString("vi-VN")} nghìn`;
    }
  }

  return formatCurrency(deposit);
}

/**
 * Format area in m²
 */
export function formatArea(area: number): string {
  if (!area) return "Chưa xác định";
  return `${area} m²`;
}

/**
 * Time ago formatting in Vietnamese
 */
export function timeAgo(dateStringOrTimestamp: string | number): string {
  const date = new Date(dateStringOrTimestamp);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return "Vừa xong";
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} phút trước`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} giờ trước`;
  if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)} ngày trước`;
  if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 604800)} tuần trước`;
  
  return date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/**
 * Generate slug from Vietnamese string
 */
export function slugify(text: string): string {
  return text
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9 -]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

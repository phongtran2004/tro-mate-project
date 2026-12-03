"use client";

import { useAuth } from "@/context/AuthContext";
import { useGetMyListingsQuery } from "@/store/api/listingApi";
import { useGetMyLeadsQuery } from "@/store/api/leadApi";

export type AccountMode = "LANDLORD" | "RENTER" | "LOADING";

/** Các trang trong /quan-ly chỉ dành cho chủ trọ (người thuê vào thẳng sẽ thấy lời mời đăng tin). */
export const LANDLORD_ONLY_PATHS = [
  "/quan-ly/tin-dang",
  "/quan-ly/khach-hang",
  "/quan-ly/day-tro",
  "/quan-ly/doanh-thu-hoa-don",
] as const;

export function isLandlordOnlyPath(pathname: string): boolean {
  return LANDLORD_ONLY_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * Chế độ hiển thị của khu vực /quan-ly, dùng chung cho trang tổng quan và thanh điều hướng để hai nơi luôn khớp nhau:
 * tài khoản chưa có tin đăng nào (kể cả nháp, đã ẩn, hết hạn) và chưa có khách liên hệ là người đi thuê.
 * Hai truy vấn dùng đúng tham số của trang tổng quan và LeadContext nên chia sẻ bộ nhớ đệm, không gọi API thêm.
 */
export function useAccountMode(): { mode: AccountMode } {
  const { isAuthenticated, isAuthHydrated } = useAuth();
  const listings = useGetMyListingsQuery(undefined, { skip: !isAuthenticated });
  const leads = useGetMyLeadsQuery({ scope: "landlord" }, { skip: !isAuthenticated });

  if (!isAuthHydrated || !isAuthenticated) return { mode: "LOADING" };
  // Chưa có dữ liệu lần đầu: chưa kết luận để tránh nháy sai giao diện
  if ((!listings.data && !listings.isError) || (!leads.data && !leads.isError)) return { mode: "LOADING" };
  // Lỗi mạng: giữ giao diện chủ trọ đầy đủ thay vì ẩn bớt chức năng của người đang cho thuê
  if (listings.isError || leads.isError) return { mode: "LANDLORD" };

  const hasListings = (listings.data?.items.length ?? 0) > 0;
  const hasLeads = (leads.data?.length ?? 0) > 0;
  return { mode: hasListings || hasLeads ? "LANDLORD" : "RENTER" };
}

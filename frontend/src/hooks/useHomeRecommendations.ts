import { useAuth } from "@/context/AuthContext";
import { useGetRecommendedListingsQuery } from "@/store/api/listingApi";
import { useGrantedLocation } from "./useGrantedLocation";

/**
 * Gợi ý cá nhân hóa của trang chủ, dùng chung cho mục gợi ý (5 tin) và danh sách khám phá bên dưới:
 * cả hai gọi cùng tham số nên chỉ có một yêu cầu tới máy chủ, và danh sách bên dưới biết cần bỏ qua
 * những tin nào.
 */
export function useHomeRecommendations() {
  const { user } = useAuth();
  const location = useGrantedLocation();
  const viewerKey = user?.id ?? "guest";
  const { data, isLoading, isError } = useGetRecommendedListingsQuery({
    limit: 5,
    latitude: location?.latitude,
    longitude: location?.longitude,
    viewerKey,
  });

  return {
    recommended: data,
    /** Đã có kết quả hoặc đã lỗi: các phần phụ thuộc có thể tiếp tục. */
    isSettled: !isLoading || isError,
    location,
    viewerKey,
  };
}

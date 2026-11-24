"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { ListingCard } from "@/components/listing/ListingCard";
import { useGetHomeFeedQuery } from "@/store/api/listingApi";
import { useHomeRecommendations } from "@/hooks/useHomeRecommendations";
import { RoomCategory } from "@/types/listing";

interface FeaturedListingsProps {
  activeCategory?: string; // "ALL" | RoomCategory
}

const PAGE_SIZE = 12;

/**
 * Danh sách khám phá ở trang chủ. Máy chủ xếp theo khu vực người dùng quan tâm (suy từ hành vi hoặc vị
 * trí) rồi tới hạng tin, và trả theo từng trang; trình duyệt không còn tải toàn bộ tin về để tự sắp xếp.
 * Các tin đã nằm ở mục gợi ý phía trên được bỏ qua để hai phần không lặp nhau.
 */
export function FeaturedListings({ activeCategory = "ALL" }: FeaturedListingsProps) {
  const { recommended, isSettled, location, viewerKey } = useHomeRecommendations();
  const [page, setPage] = useState(1);
  const category = activeCategory === "ALL" ? undefined : (activeCategory as RoomCategory);
  const exclude = recommended?.items.map((item) => item.id).join(",") ?? "";

  // Đổi tab, đổi tài khoản hoặc đổi danh sách gợi ý thì bắt đầu lại từ trang đầu
  useEffect(() => {
    setPage(1);
  }, [category, viewerKey, exclude]);

  const { data, isLoading, isFetching } = useGetHomeFeedQuery(
    {
      page,
      limit: PAGE_SIZE,
      category,
      latitude: location?.latitude,
      longitude: location?.longitude,
      exclude,
      viewerKey,
    },
    // Chờ mục gợi ý có kết quả (hoặc lỗi) để biết cần bỏ qua những tin nào
    { skip: !isSettled },
  );

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const hasMore = items.length < total;
  const showSkeleton = !isSettled || (isLoading && items.length === 0);

  // Tiêu đề chỉ nêu tên một khu vực khi khu vực đó đủ tin để lấp hàng đầu (máy chủ quyết định);
  // nếu không thì dùng tiêu đề chung, còn phần giải thích cách xếp nằm ở dòng phụ.
  const title =
    data?.basis === "BEHAVIOR" && data.areaLabel
      ? `Phòng quanh ${data.areaLabel}`
      : data?.basis === "BEHAVIOR"
        ? "Phòng dành cho bạn"
        : data?.basis === "LOCATION"
          ? "Phòng gần bạn"
          : "Tất cả phòng đang cho thuê";

  const nearYou = data?.nearYouCount ?? 0;
  const fromBehaviour = (data?.inAreaCount ?? 0) - nearYou;
  const first: string[] = [];
  if (fromBehaviour > 0) first.push(`${fromBehaviour} tin ở khu vực bạn từng xem hoặc liên hệ`);
  if (nearYou > 0) first.push(`${nearYou} tin gần vị trí hiện tại của bạn`);
  const subtitle = first.length
    ? `Xếp trước: ${first.join(", rồi ")}. Sau đó là ${total - (data?.inAreaCount ?? 0)} tin ở nơi khác.`
    : `${total} tin đang hiển thị, tin nổi bật và tin mới đăng được xếp trước`;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="mb-6">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">{title}</h2>
        {!showSkeleton && <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{subtitle}</p>}
      </div>

      {showSkeleton ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="bg-white rounded-xl border border-slate-200 overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-slate-200" />
              <div className="p-4 space-y-3">
                <div className="h-4 bg-slate-200 rounded w-full" />
                <div className="h-4 bg-slate-200 rounded w-3/4" />
                <div className="flex gap-2">
                  <div className="h-5 bg-red-100 rounded w-24" />
                  <div className="h-5 bg-slate-100 rounded w-16" />
                </div>
                <div className="h-3 bg-slate-100 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          {items.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {items.map((listing) => (
                <ListingCard key={listing.id} listing={listing} layout="grid" />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-sm text-slate-500">
              <p className="font-semibold text-slate-700 mb-1">Chưa có tin đăng nào</p>
              <p>Hiện chưa có phòng trọ thuộc loại này. Hãy thử chọn loại phòng khác.</p>
            </div>
          )}

          {hasMore && (
            <div className="flex justify-center mt-8">
              <button
                onClick={() => setPage((current) => current + 1)}
                disabled={isFetching}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:cursor-wait disabled:opacity-60"
              >
                <span>{isFetching ? "Đang tải..." : `Xem thêm phòng (còn ${total - items.length} tin)`}</span>
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

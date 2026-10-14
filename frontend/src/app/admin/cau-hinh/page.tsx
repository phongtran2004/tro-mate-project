"use client";

import React, { useState, useEffect } from "react";
import { Save, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  useGetAdminListingPackagesQuery,
  useUpdateAdminListingPackageMutation,
} from "@/store/api/adminApi";

interface PackageItem {
  id: string;
  badge: string;
  badgeStyle: string;
  cardBorder: string;
  level: number;
  title: string;
  description: string;
  unit: string;
  price: number;
  dbId?: string;
}

const DEFAULT_PACKAGES: PackageItem[] = [
  {
    id: "normal",
    badge: "Gói Tin Thường",
    badgeStyle: "bg-slate-100 text-slate-700 border-slate-200",
    cardBorder: "border-slate-200",
    level: 0,
    title: "Gói Tin Thường",
    description: "Gói đăng tin cơ bản miễn phí hiển thị trong danh mục tìm kiếm",
    unit: "VNĐ / ngày",
    price: 0,
  },
  {
    id: "push_24h",
    badge: "Gói Đẩy Tin Nhanh 24H",
    badgeStyle: "bg-slate-100 text-slate-700 border-slate-200",
    cardBorder: "border-slate-200",
    level: 1,
    title: "Gói Đẩy Tin Nhanh 24H",
    description: "Làm mới tin và đẩy lên trang đầu tìm kiếm trong 24 giờ",
    unit: "VNĐ / lượt đẩy",
    price: 3000,
  },
  {
    id: "vip_silver",
    badge: "Gói VIP Bạc",
    badgeStyle: "bg-blue-50 text-blue-700 border-blue-200",
    cardBorder: "border-blue-200",
    level: 2,
    title: "Gói VIP Bạc",
    description: "Huy hiệu Bạc nổi bật, ưu tiên hiển thị cao hơn tin thường (x5 lượt tiếp cận)",
    unit: "VNĐ / ngày",
    price: 5000,
  },
  {
    id: "vip_gold",
    badge: "Gói VIP Vàng",
    badgeStyle: "bg-amber-50 text-amber-700 border-amber-200",
    cardBorder: "border-amber-200",
    level: 3,
    title: "Gói VIP Vàng",
    description: "Huy hiệu Vàng nổi bật, xuất hiện ở nhóm đầu trang quận/huyện (x15 lượt tiếp cận)",
    unit: "VNĐ / ngày",
    price: 15000,
  },
  {
    id: "pin_7d",
    badge: "Gói Ghim Tin Nổi Bật 7 Ngày",
    badgeStyle: "bg-slate-100 text-slate-700 border-slate-200",
    cardBorder: "border-slate-200",
    level: 3,
    title: "Gói Ghim Tin Nổi Bật 7 Ngày",
    description: "Ghim cố định tin đăng ở nhóm đầu danh sách quận/huyện trong 7 ngày",
    unit: "VNĐ / gói 7 ngày",
    price: 90000,
  },
  {
    id: "vip_diamond",
    badge: "Gói VIP Kim Cương",
    badgeStyle: "bg-rose-50 text-rose-700 border-rose-200",
    cardBorder: "border-rose-200",
    level: 4,
    title: "Gói VIP Kim Cương",
    description: "Ghim đầu trang chủ và danh mục, viền đỏ nổi bật nhất (x30 lượt tiếp cận)",
    unit: "VNĐ / ngày",
    price: 35000,
  },
  {
    id: "vip_all_30d",
    badge: "Gói VIP Toàn Diện 30 Ngày",
    badgeStyle: "bg-emerald-50 text-emerald-700 border-emerald-200",
    cardBorder: "border-slate-200",
    level: 5,
    title: "Gói VIP Toàn Diện 30 Ngày",
    description: "Ghim đầu trang chủ, gắn huy hiệu VIP và ưu tiên hiển thị gợi ý AI suốt 30 ngày",
    unit: "VNĐ / gói 30 ngày",
    price: 890000,
  },
];

export default function PricingConfigurationPage() {
  const { data: apiPackages, isLoading } = useGetAdminListingPackagesQuery();
  const [updatePackage, { isLoading: isUpdating }] = useUpdateAdminListingPackageMutation();

  const [packages, setPackages] = useState<PackageItem[]>(DEFAULT_PACKAGES);
  const [savedPrices, setSavedPrices] = useState<Record<string, number>>(
    Object.fromEntries(DEFAULT_PACKAGES.map((p) => [p.id, p.price]))
  );

  // Đồng bộ giá từ backend nếu có và đảm bảo savedPrices luôn khớp 100%
  useEffect(() => {
    if (apiPackages && apiPackages.length > 0) {
      const newSavedPrices: Record<string, number> = {};
      const updatedPackages = DEFAULT_PACKAGES.map((pkg) => {
        const match = apiPackages.find(
          (ap: any) =>
            ap.tier === pkg.id.toUpperCase() ||
            ap.id === pkg.id ||
            ap.name?.toLowerCase().includes(pkg.title.toLowerCase())
        );
        const effectivePrice =
          match && match.dailyPrice != null && Number(match.dailyPrice) > 0
            ? Number(match.dailyPrice)
            : pkg.price;
        newSavedPrices[pkg.id] = effectivePrice;
        return {
          ...pkg,
          price: effectivePrice,
          dbId: match?.id,
        };
      });
      setPackages(updatedPackages);
      setSavedPrices(newSavedPrices);
    }
  }, [apiPackages]);

  const handlePriceChange = (id: string, rawValue: string) => {
    const numeric = Number(rawValue.replace(/\D/g, ""));
    setPackages((prev) =>
      prev.map((pkg) => (pkg.id === id ? { ...pkg, price: numeric } : pkg))
    );
  };

  const handleSave = async (pkg: PackageItem) => {
    try {
      if (pkg.dbId) {
        await updatePackage({
          id: pkg.dbId,
          dailyPrice: pkg.price,
        }).unwrap();
      }
      setSavedPrices((prev) => ({ ...prev, [pkg.id]: pkg.price }));
      toast.success(`Đã cập nhật giá ${pkg.title}: ${pkg.price.toLocaleString("vi-VN")} ₫`);
    } catch (err: any) {
      toast.error(err?.data?.message || `Không thể lưu cấu hình cho ${pkg.title}`);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Header Tiêu đề trang đồng bộ */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Cấu hình bảng giá & Gói VIP
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Điều chỉnh đơn giá niêm yết, mức độ ưu tiên hiển thị và đặc quyền của các hạng VIP trên toàn sàn.
          </p>
        </div>
      </div>

      {/* Grid 4 cột trên màn hình lớn */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {packages.map((pkg) => {
          const isDirty = pkg.price !== savedPrices[pkg.id];

          return (
            <div
              key={pkg.id}
              className={cn(
                "flex flex-col justify-between rounded-xl border bg-white p-5 shadow-xs transition-all",
                pkg.cardBorder
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center whitespace-nowrap shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-semibold",
                      pkg.badgeStyle
                    )}
                  >
                    {pkg.badge}
                  </span>
                  <span className="shrink-0 whitespace-nowrap rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    Ưu tiên: Lvl {pkg.level}
                  </span>
                </div>

                <h3 className="mt-3 text-sm font-bold text-slate-900">
                  {pkg.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 min-h-[36px]">
                  {pkg.description}
                </p>
              </div>

              <div className="mt-5 space-y-3 pt-4 border-t border-slate-100">
                <div className="rounded-lg bg-[#f8fafc] p-3 border border-slate-200/80">
                  <label className="block text-[11px] font-semibold text-slate-500">
                    Đơn giá niêm yết ({pkg.unit}):
                  </label>
                  <div className="mt-1.5 relative flex items-center">
                    <input
                      type="text"
                      value={pkg.price.toLocaleString("vi-VN")}
                      onChange={(e) => handlePriceChange(pkg.id, e.target.value)}
                      className="h-8 w-full rounded-md border border-slate-200 bg-white pl-3 pr-8 text-xs font-bold text-slate-900 focus:border-slate-400 focus:outline-none"
                    />
                    <span className="absolute right-3 text-xs font-semibold text-slate-400">
                      ₫
                    </span>
                  </div>
                </div>

                {/* Nút Lưu chỉ sáng đỏ khi có thay đổi (isDirty = true) */}
                <button
                  disabled={!isDirty || isUpdating}
                  onClick={() => handleSave(pkg)}
                  className={cn(
                    "flex h-8 w-full items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-all",
                    isDirty
                      ? "bg-[#e03c31] hover:bg-[#c82b21] text-white shadow-xs cursor-pointer"
                      : "bg-slate-100 text-slate-400 border border-slate-200/60 cursor-not-allowed"
                  )}
                >
                  <Save className="size-3.5" />
                  <span>{isDirty ? "Lưu thay đổi" : "Đã lưu cấu hình"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

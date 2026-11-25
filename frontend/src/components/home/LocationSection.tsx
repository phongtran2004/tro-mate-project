"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { useGetTopAreasQuery } from "@/store/api/listingApi";
import { formatPrice } from "@/lib/utils";

/**
 * Các tỉnh thành có nhiều phòng nhất. Số tin và ảnh lấy từ tin đang hiển thị thật: ảnh là ảnh bìa của một
 * phòng ở chính nơi đó. Không có dữ liệu thì không hiện mục này, thay vì hiện con số hay tấm ảnh minh họa.
 */
export function LocationSection() {
  const { data: areas = [], isLoading } = useGetTopAreasQuery();
  if (!isLoading && areas.length === 0) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="mb-6">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Phòng trọ theo địa điểm</h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Các tỉnh thành đang có nhiều phòng cho thuê nhất trên Trọ Mate</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
        {isLoading
          ? Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="h-44 rounded-xl border border-slate-200 bg-slate-100 animate-pulse" />
            ))
          : areas.map((area) => (
              <Link
                key={area.province}
                href={`/phong-tro?province=${encodeURIComponent(area.province)}`}
                className="relative h-44 rounded-xl overflow-hidden border border-slate-200 shadow-xs block bg-slate-800"
              >
                {area.imageUrl ? (
                  <Image
                    src={area.imageUrl}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 33vw, 20vw"
                    className="object-cover"
                  />
                ) : (
                  <MapPin className="absolute right-3 top-3 h-6 w-6 text-white/40" aria-hidden="true" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <h3 className="font-bold text-base leading-tight">{area.province}</h3>
                  <p className="text-[11px] text-slate-200 mt-0.5 font-medium">
                    {area.count.toLocaleString("vi-VN")} phòng · từ {formatPrice(area.minPrice).replace("/tháng", "")}
                  </p>
                </div>
              </Link>
            ))}
      </div>
    </section>
  );
}

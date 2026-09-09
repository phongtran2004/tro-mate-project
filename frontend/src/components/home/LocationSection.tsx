import React from "react";
import Image from "next/image";
import Link from "next/link";
import { PROVINCES } from "@/lib/constants";

export function LocationSection() {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Phòng trọ theo địa điểm
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Khám phá phòng trọ, căn hộ mini tại các thành phố và trung tâm đại học lớn
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
        {PROVINCES.map((prov) => (
          <Link
            key={prov.code}
            href={`/phong-tro?province=${encodeURIComponent(prov.name)}`}
            className="group relative h-44 rounded-xl overflow-hidden border border-slate-200 shadow-xs hover:shadow-md transition-all duration-200 block"
          >
            {/* Background Image */}
            <Image
              src={prov.image}
              alt={prov.name}
              fill
              sizes="(max-width: 768px) 100vw, 20vw"
              className="object-cover group-hover:scale-105 transition-transform duration-300"
            />
            {/* Gradient Overlay for text readability only */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

            {/* Content text */}
            <div className="absolute bottom-3 left-3 right-3 text-white">
              <h3 className="font-bold text-base leading-tight group-hover:text-amber-300 transition-colors">
                {prov.name}
              </h3>
              <p className="text-[11px] text-slate-200 mt-0.5 font-medium">
                {prov.totalCount.toLocaleString("vi-VN")} tin đăng
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}


"use client";

import React from "react";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, PlusCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { DashboardSidebar } from "@/components/dashboard/DashboardSidebar";
import { isLandlordOnlyPath, useAccountMode } from "@/hooks/useAccountMode";

/** Người đi thuê mở thẳng trang dành cho chủ trọ: mời đăng tin thay vì hiện một trang quản lý trống. */
function LandlordOnlyNotice() {
  return (
    <div className="max-w-xl mx-auto mt-6 bg-white rounded-xl border border-slate-200 shadow-xs p-6 sm:p-8 text-center space-y-3">
      <div className="w-12 h-12 mx-auto rounded-full bg-red-50 border border-red-100 text-[#e03c31] flex items-center justify-center">
        <PlusCircle className="w-6 h-6" />
      </div>
      <h1 className="text-base sm:text-lg font-bold text-slate-900">Mục này dành cho chủ trọ</h1>
      <p className="text-xs sm:text-sm text-slate-500">
        Bạn chưa có tin đăng nào. Khi bạn đăng tin cho thuê, các mục quản lý tin đăng, khách hàng và dãy trọ sẽ được mở tại đây.
      </p>
      <div className="flex flex-wrap justify-center gap-2 pt-1">
        <Link
          href="/dang-tin"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#e03c31] hover:bg-[#c82b21] text-white text-xs sm:text-sm font-bold transition-colors"
        >
          <PlusCircle className="w-4 h-4" /> Đăng tin cho thuê
        </Link>
        <Link
          href="/quan-ly"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-semibold transition-colors"
        >
          Về trang tổng quan
        </Link>
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isAuthHydrated } = useAuth();
  const { mode } = useAccountMode();

  useEffect(() => {
    if (isAuthHydrated && !isAuthenticated) {
      router.replace(`/?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [isAuthHydrated, isAuthenticated, pathname, router]);

  if (!isAuthHydrated || !isAuthenticated) return null;

  const landlordOnly = isLandlordOnlyPath(pathname);

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#f4f5f7] flex flex-col lg:flex-row">
      <DashboardSidebar />
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-lg:pb-24 overflow-y-auto w-full min-w-0">
        {landlordOnly && mode === "LOADING" ? (
          <div className="py-24 flex items-center justify-center text-xs text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Đang tải...
          </div>
        ) : landlordOnly && mode === "RENTER" ? (
          <LandlordOnlyNotice />
        ) : (
          children
        )}
      </main>
    </div>
  );
}

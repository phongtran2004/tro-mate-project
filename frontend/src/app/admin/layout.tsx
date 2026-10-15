"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminTopbar } from "@/components/admin/AdminTopbar";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, isAuthHydrated } = useAuth();

  useEffect(() => {
    if (isAuthHydrated && !isAuthenticated) {
      router.replace(`/?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [isAuthHydrated, isAuthenticated, pathname, router]);

  if (!isAuthHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc]">
        <div className="flex items-center gap-2 text-slate-500 text-sm">
          <div className="w-5 h-5 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
          <span>Đang xác thực quyền quản trị...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  // Authorization check for ADMIN role
  if (user?.role !== "ADMIN") {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl p-6 shadow-sm border border-slate-200 text-center">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 mb-2">Quyền truy cập bị từ chối</h2>
          <p className="text-xs text-slate-600 mb-6 leading-relaxed">
            Khu vực này chỉ dành cho Quản trị viên hệ thống (Admin). Tài khoản của bạn hiện là{" "}
            <strong>{user?.role}</strong> và không có quyền truy cập vào phân hệ này.
          </p>
          <div className="flex gap-2 justify-center">
            <Link
              href="/quan-ly"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Về Trung tâm Quản lý</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col">
      <AdminTopbar />
      <div className="flex-1 flex flex-col lg:flex-row min-w-0">
        <AdminSidebar />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto w-full min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}

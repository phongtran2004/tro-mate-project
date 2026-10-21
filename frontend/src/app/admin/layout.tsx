"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminTopbar } from "@/components/admin/AdminTopbar";
import { toast } from "sonner";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, isAuthHydrated } = useAuth();

  useEffect(() => {
    // 1. Kiểm tra nhanh trực tiếp từ localStorage ngay khi mount
    let storedRole: string | null = null;
    try {
      const rawUser = localStorage.getItem("tromate_user");
      if (rawUser) {
        storedRole = JSON.parse(rawUser)?.role;
      }
    } catch {
      // ignore
    }

    if (storedRole !== "ADMIN") {
      toast.error("Tài khoản không có quyền!", { id: "admin-access-denied" });
      router.replace("/");
    }
  }, [router]);

  useEffect(() => {
    if (!isAuthHydrated) return;

    if (!isAuthenticated || user?.role !== "ADMIN") {
      toast.error("Tài khoản không có quyền!", { id: "admin-access-denied" });
      router.replace("/");
    }
  }, [isAuthHydrated, isAuthenticated, user, router]);

  // Nếu không phải ADMIN hoặc chưa xác thực: Return null ngay lập tức!
  // Tuyệt đối không hiển thị màn hình chờ hay loading spinner trung gian.
  if (!isAuthHydrated || !isAuthenticated || user?.role !== "ADMIN") {
    return null;
  }

  // Đã xác thực đúng quyền ADMIN: Cho phép vào Bảng điều hành Quản trị
  return (
    <div className="min-h-screen relative flex flex-col">
      {/* Background nền mờ bất động sản cao cấp */}
      <div
        className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-105 filter blur-[6px] brightness-[1.02]"
          style={{ backgroundImage: `url('/images/admin-bg.jpg')` }}
        />
        {/* Lớp phủ sáng sang trọng: loại bỏ sương tối, giữ cho không gian kiến trúc trong trẻo và tôn bật tuyệt đối độ tương phản của chữ và thẻ */}
        <div className="absolute inset-0 bg-white/40" />
        <div className="absolute inset-0 bg-gradient-to-b from-white/50 via-slate-50/20 to-slate-100/40" />
      </div>

      <div className="relative z-10 flex flex-col min-h-screen">
        <AdminTopbar />
        <div className="flex-1 flex flex-col lg:flex-row min-w-0">
          <AdminSidebar />
          <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto w-full min-w-0">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}


